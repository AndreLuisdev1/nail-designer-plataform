// Prova do cadastro por e-mail e senha, sem confirmação de e-mail, contra o stack local (Kong, GoTrue, PostgREST).
// Uso: npm run db:cadastro (stack no ar e banco com seed). Só roda contra o Supabase local.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'

const pg = createRequire(import.meta.url)('../../../frontend/node_modules/pg')

// Chaves de `supabase status -o env` (CLI 3.4): API_URL e ANON_KEY
const saida = execFileSync('npx', ['supabase', '--workdir', '..', 'status', '-o', 'env'], {
  cwd: new URL('../../../frontend/', import.meta.url), encoding: 'utf8', shell: true,
})
const env = Object.fromEntries([...saida.matchAll(/^(\w+)="(.*)"$/gm)].map((m) => [m[1], m[2]]))
const { API_URL, ANON_KEY, DB_URL } = env
assert(API_URL?.startsWith('http://127.0.0.1'), `API_URL inesperada: ${API_URL}`)
assert(ANON_KEY, 'ANON_KEY ausente na saída do supabase status')
// a limpeza no fim é destrutiva: sem DB_URL local o pg cairia nas variáveis PG* do ambiente
assert(DB_URL?.includes('@127.0.0.1:'), `DB_URL ausente ou não local: ${DB_URL}`)

async function chamar(caminho, { metodo = 'POST', corpo, token } = {}) {
  const r = await fetch(`${API_URL}${caminho}`, {
    method: metodo,
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${token ?? ANON_KEY}`, 'Content-Type': 'application/json' },
    body: corpo && JSON.stringify(corpo),
  })
  return { status: r.status, json: await r.json().catch(() => null) }
}

const email = `cadastro-${Date.now()}@teste.local`
const senha = 'senha-segura-123'
// como o site: no cadastro só os aceites; nome e celular vão direto para a ficha
const dados = { aceite_termos: true, aceite_promocoes: false }

try {
  // 1. cadastro devolve sessão na hora, com e-mail já confirmado
  const c1 = await chamar('/auth/v1/signup', { corpo: { email, password: senha, data: dados } })
  assert.equal(c1.status, 200, `caso 1: signup devolveu ${c1.status} ${JSON.stringify(c1.json)}`)
  assert(c1.json.access_token, 'caso 1: sem access_token (enable_confirmations ainda ligado?)')
  assert(c1.json.user?.email_confirmed_at, 'caso 1: email_confirmed_at vazio')
  const token = c1.json.access_token
  console.log('ok 1: signup devolve sessão e e-mail confirmado')

  const f = await chamar('/rest/v1/rpc/atualizar_meus_dados', { token, corpo: { p_nome: 'Cliente Prova', p_celular: '+55 11 91234-5678' } })
  assert.equal(f.status, 200, `caso 1: atualizar_meus_dados devolveu ${f.status} ${JSON.stringify(f.json)}`)
  const conferir = new pg.Client({ connectionString: DB_URL })
  await conferir.connect()
  try {
    const { rows: [linha] } = await conferir.query(
      `select u.raw_user_meta_data as meta, c.nome, c.celular,
              (select count(*)::int from public.consentimentos s where s.cliente_id = c.id) as aceites
         from auth.users u join public.clientes c on c.user_id = u.id where u.email = $1`,
      [email],
    )
    assert(!('nome' in linha.meta) && !('celular' in linha.meta), `caso 1: metadados com dado pessoal: ${Object.keys(linha.meta)}`)
    assert.deepEqual([linha.nome, linha.celular, linha.aceites], ['Cliente Prova', '11912345678', 2], 'caso 1: ficha ou aceites')
  } finally {
    await conferir.end()
  }
  console.log('ok 1b: metadados sem nome nem celular; ficha e aceites gravados')

  // 2. a conta serve para agendar (criar_agendamento exige e-mail confirmado e aceite)
  const sv = await chamar('/rest/v1/servicos?slug=eq.gel&select=id', { metodo: 'GET', token })
  assert.equal(sv.json?.length, 1, 'caso 2: serviço gel não achado (rode npm run db:reset)')
  const hs = await chamar('/rest/v1/rpc/horarios_disponiveis', { token, corpo: { p_servico_id: sv.json[0].id } })
  assert.equal(hs.status, 200, `caso 2: horarios_disponiveis devolveu ${hs.status}`)
  assert(hs.json.length > 0, 'caso 2: sem horários disponíveis')
  const { data, hora } = hs.json[0]
  const ag = await chamar('/rest/v1/rpc/criar_agendamento', { token, corpo: { p_servico_id: sv.json[0].id, p_data: data, p_hora: hora } })
  assert.equal(ag.status, 200, `caso 2: criar_agendamento devolveu ${ag.status} ${JSON.stringify(ag.json)}`)
  assert.equal(ag.json.status, 'confirmado', 'caso 2: agendamento não confirmado')
  console.log(`ok 2: agendamento ${data} ${hora} confirmado`)

  // 3. e-mail repetido
  const c3 = await chamar('/auth/v1/signup', { corpo: { email, password: senha, data: dados } })
  console.log(`caso 3: ${c3.status} ${c3.json?.error_code}`)
  assert.equal(c3.status, 422, 'caso 3: status')
  assert.equal(c3.json.error_code, 'user_already_exists', 'caso 3: error_code')

  // 4. senha curta
  const c4 = await chamar('/auth/v1/signup', { corpo: { email: `cadastro-curta-${Date.now()}@teste.local`, password: '1234567', data: dados } })
  console.log(`caso 4: ${c4.status} ${c4.json?.error_code}`)
  assert.equal(c4.status, 422, 'caso 4: status')
  assert.equal(c4.json.error_code, 'weak_password', 'caso 4: error_code')

  // 5. senha errada no login
  const c5 = await chamar('/auth/v1/token?grant_type=password', { corpo: { email, password: 'senha-errada-999' } })
  console.log(`caso 5: ${c5.status} ${c5.json?.error_code}`)
  assert.equal(c5.status, 400, 'caso 5: status')
  assert.equal(c5.json.error_code, 'invalid_credentials', 'caso 5: error_code')

  console.log('todos os 5 casos passaram')
} finally {
  // apaga só o que esta execução criou (o e-mail do caso 4 nunca vira conta: o signup é rejeitado)
  const db = new pg.Client({ connectionString: DB_URL })
  await db.connect()
  const u = 'select id from auth.users where email = $1'
  await db.query(`delete from public.agendamentos where cliente_id in (select id from public.clientes where user_id in (${u}))`, [email])
  await db.query(`delete from public.clientes where user_id in (${u})`, [email])
  await db.query('delete from auth.users where email = $1', [email])
  await db.end()
}
