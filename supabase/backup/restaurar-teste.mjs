// Prova que o backup restaura: cria conta e agendamento, faz o dump como o workflow (dump.sh), recria o banco local,
// restaura e confere ficha, agendamento, consentimentos e o login com a mesma senha. Uso: npm run db:restaurar-teste
// Só roda contra o Supabase local. pg_dump/pg_restore rodam dentro do container do banco (traz o cliente do Postgres 17).
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const pg = createRequire(import.meta.url)('../../frontend/node_modules/pg')
const FRONTEND = new URL('../../frontend/', import.meta.url)

const supabase = (...a) =>
  execFileSync('npx', ['supabase', '--workdir', '..', ...a], { cwd: FRONTEND, encoding: 'utf8', shell: true })
const env = Object.fromEntries([...supabase('status', '-o', 'env').matchAll(/^(\w+)="(.*)"$/gm)].map((m) => [m[1], m[2]]))
const { API_URL, ANON_KEY, DB_URL } = env
assert(API_URL?.startsWith('http://127.0.0.1'), `API_URL inesperada: ${API_URL}`)
assert(ANON_KEY, 'ANON_KEY ausente na saída do supabase status')
// o reset apaga o banco: nunca pode apontar para outro que não o local
assert(DB_URL?.includes('@127.0.0.1:'), `DB_URL ausente ou não local: ${DB_URL}`)

const docker = (args, opcoes) => execFileSync('docker', args, { encoding: 'utf8', ...opcoes })
const container = docker(['ps', '--format', '{{.Names}}']).split(/\r?\n/).find((n) => n.startsWith('supabase_db_'))
assert(container, 'container do banco (supabase_db_*) não encontrado: suba o stack com npm run db:start')
// dentro do container o Postgres escuta na 5432; a senha local não é segredo
const URL_NO_CONTAINER = 'postgresql://postgres:postgres@127.0.0.1:5432/postgres'

async function chamar(caminho, { corpo, token, metodo = 'POST' } = {}) {
  const r = await fetch(`${API_URL}${caminho}`, {
    method: metodo,
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${token ?? ANON_KEY}`, 'Content-Type': 'application/json' },
    body: corpo && JSON.stringify(corpo),
  })
  return { status: r.status, json: await r.json().catch(() => null) }
}

// A ficha, os agendamentos e os consentimentos da conta, como JSON (mesmos valores, na mesma ordem)
async function fotografia(userId) {
  const c = new pg.Client({ connectionString: DB_URL })
  await c.connect()
  try {
    const q = async (sql) => (await c.query(sql, [userId])).rows.map((r) => r.j)
    const dono = 'cliente_id in (select id from public.clientes where user_id = $1)'
    return {
      fichas: await q('select to_jsonb(c) j from public.clientes c where user_id = $1'),
      agendamentos: await q(`select to_jsonb(a) j from public.agendamentos a where ${dono} order by id`),
      consentimentos: await q(`select to_jsonb(s) j from public.consentimentos s where ${dono} order by id`),
    }
  } finally {
    await c.end()
  }
}

const pasta = mkdtempSync(join(tmpdir(), 'restaurar-teste-'))
const email = `restaurar-${Date.now()}@teste.local`
const senha = 'senha-segura-123'
try {
  // 1. conta e agendamento pela API (a ficha e os consentimentos nascem do gatilho ao_criar_usuario)
  const dados = { nome: 'Cliente Restaura', celular: '11912345678', aceite_termos: true, aceite_promocoes: true }
  const c1 = await chamar('/auth/v1/signup', { corpo: { email, password: senha, data: dados } })
  assert.equal(c1.status, 200, `signup devolveu ${c1.status}`)
  const { access_token: token, user } = c1.json
  const sv = await chamar('/rest/v1/servicos?slug=eq.gel&select=id', { metodo: 'GET', token })
  assert.equal(sv.json?.length, 1, 'serviço gel não achado (rode npm run db:reset)')
  const hs = await chamar('/rest/v1/rpc/horarios_disponiveis', { token, corpo: { p_servico_id: sv.json[0].id } })
  assert(hs.json?.length > 0, 'sem horários disponíveis')
  const { data, hora } = hs.json[0]
  const ag = await chamar('/rest/v1/rpc/criar_agendamento', { token, corpo: { p_servico_id: sv.json[0].id, p_data: data, p_hora: hora } })
  assert.equal(ag.status, 200, `criar_agendamento devolveu ${ag.status}`)
  const antes = await fotografia(user.id)
  assert.equal(antes.fichas.length, 1, 'antes: uma ficha')
  assert.equal(antes.agendamentos.length, 1, 'antes: um agendamento')
  assert(antes.consentimentos.length >= 3, 'antes: termos, privacidade e promoções')

  // 2. dump pelo mesmo dump.sh do workflow (o script vai por stdin; CRLF do checkout no Windows é removido)
  const dumpSh = readFileSync(new URL('./dump.sh', import.meta.url), 'utf8').replaceAll('\r', '')
  docker(['exec', '-i', container, 'sh', '-s', '--', URL_NO_CONTAINER, '/tmp/backup.dump'], { input: dumpSh })
  const local = join(pasta, 'backup.dump')
  docker(['cp', `${container}:/tmp/backup.dump`, local])
  console.log('ok 1: conta, agendamento e dump criados')

  // 3. recria o banco (migrações, sem seed) como numa conta Supabase nova
  supabase('db', 'reset', '--no-seed')
  const vazio = await fotografia(user.id)
  assert.equal(vazio.fichas.length, 0, 'o reset não limpou a ficha')

  // 4. restaura. --data-only: o schema vem das migrações. --disable-triggers: sem isso o ao_criar_usuario criaria
  // uma ficha nova para cada auth.users restaurado e duplicaria a que vem no dump (precisa de superusuário: supabase_admin).
  // As linhas que as migrações já criam (auth.schema_migrations, configuracoes) saem do dump pelo -L e são trocadas pelas do backup.
  const URL_ADMIN = 'postgresql://supabase_admin:postgres@127.0.0.1:5432/postgres'
  docker(['cp', local, `${container}:/tmp/backup.dump`])
  const roteiro = [
    'set -e', // sem isso o status do sh seria o do rm e esconderia a falha do pg_restore
    `psql "$1" -q -c 'truncate public.configuracoes'`,
    `pg_restore -l /tmp/backup.dump | grep -v 'TABLE DATA auth schema_migrations' > /tmp/backup.lista`,
    `pg_restore --data-only --disable-triggers --exit-on-error --no-owner --no-privileges -L /tmp/backup.lista -d "$1" /tmp/backup.dump`,
    'rm /tmp/backup.dump /tmp/backup.lista',
  ].join('\n')
  const r = spawnSync('docker', ['exec', '-i', container, 'sh', '-s', '--', URL_ADMIN], { input: roteiro, encoding: 'utf8' })
  assert.equal(r.status, 0, `pg_restore falhou: ${r.stderr}`)
  console.log('ok 2: restaurado')

  // 5. mesmos valores, sem duplicar
  const depois = await fotografia(user.id)
  assert.deepEqual(depois.fichas, antes.fichas, 'ficha diferente (ou duplicada) depois da restauração')
  assert.deepEqual(depois.agendamentos, antes.agendamentos, 'agendamento diferente depois da restauração')
  assert.deepEqual(depois.consentimentos, antes.consentimentos, 'consentimentos diferentes depois da restauração')
  console.log('ok 3: ficha, agendamento e consentimentos iguais')

  // 6. o login da mesma conta com a mesma senha
  const l = await chamar('/auth/v1/token?grant_type=password', { corpo: { email, password: senha } })
  assert.equal(l.status, 200, `login depois da restauração devolveu ${l.status} ${l.json?.error_code}`)
  assert.equal(l.json.user.id, user.id, 'login entrou em outro usuário')
  console.log('ok 4: login com a mesma senha funciona')
} finally {
  rmSync(pasta, { recursive: true, force: true })
}
