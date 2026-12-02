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

// os scripts vão por stdin ao sh do container; o CRLF do checkout no Windows é removido
const lerSh = (nome) => readFileSync(new URL(nome, import.meta.url), 'utf8').replaceAll('\r', '')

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

  // 2. dump pelo mesmo dump.sh do workflow
  docker(['exec', '-i', container, 'sh', '-s', '--', URL_NO_CONTAINER, '/tmp/backup.dump'], { input: lerSh('./dump.sh') })
  const local = join(pasta, 'backup.dump')
  docker(['cp', `${container}:/tmp/backup.dump`, local])
  // o arquivo não leva sessões vivas, tokens de uso único nem o log de auditoria (IP e e-mail)
  const indice = docker(['exec', container, 'pg_restore', '-l', '/tmp/backup.dump'])
  assert.match(indice, /TABLE DATA auth users /, 'o dump perdeu as contas')
  const proibidas = ['refresh_tokens', 'sessions', 'mfa_amr_claims', 'mfa_challenges', 'flow_state', 'one_time_tokens', 'audit_log_entries']
  assert.deepEqual(proibidas.filter((t) => indice.includes(`TABLE DATA auth ${t} `)), [], 'dados de sessão ou log no dump')
  console.log('ok 1: conta, agendamento e dump criados, sem sessões nem log')

  // restaurar.sh recusa banco que não seja local, antes de tocar em qualquer coisa
  const recusa = spawnSync('docker', ['exec', '-i', container, 'sh', '-s', '--', 'postgresql://postgres.abc:senha@aws-0-sa-east-1.pooler.supabase.com:5432/postgres', '/nao/existe.dump'], { input: lerSh('./restaurar.sh'), encoding: 'utf8' })
  assert.equal(recusa.status, 1, `restaurar.sh devia recusar banco hospedado: ${recusa.status} ${recusa.stderr}`)
  assert.equal(recusa.stderr.trim(), 'só banco local', 'recusa com outra mensagem: o script passou da guarda')

  // 3. recria o banco (migrações, sem seed) como numa conta Supabase nova
  supabase('db', 'reset', '--no-seed')
  const vazio = await fotografia(user.id)
  assert.equal(vazio.fichas.length, 0, 'o reset não limpou a ficha')

  // 4. restaura pelo restaurar.sh (a receita do dono; as opções e o porquê estão nele), como supabase_admin
  const URL_ADMIN = 'postgresql://supabase_admin:postgres@127.0.0.1:5432/postgres'
  docker(['cp', local, `${container}:/tmp/backup.dump`])
  const r = spawnSync('docker', ['exec', '-i', container, 'sh', '-s', '--', URL_ADMIN, '/tmp/backup.dump'], { input: lerSh('./restaurar.sh'), encoding: 'utf8' })
  docker(['exec', container, 'rm', '-f', '/tmp/backup.dump'])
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
