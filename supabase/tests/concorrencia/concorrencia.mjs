// Corrida real entre sessões do Postgres (o pgTAP roda numa sessão só e não consegue). Uso: npm run db:concorrencia
// Cria a própria massa (confirmada no banco), roda 5 casos e apaga tudo no fim. Só roda contra o banco local do Supabase CLI.
import { createRequire } from 'node:module'

const pg = createRequire(import.meta.url)('../../../frontend/node_modules/pg')

// Fixos de propósito, sem variável de ambiente: o script apaga linhas, então nunca pode apontar para outro banco.
// Credenciais padrão do banco local do Supabase CLI; não são segredo.
const CONEXAO = { host: '127.0.0.1', port: 54322, user: 'postgres', password: 'postgres', database: 'postgres' }
const SEGURA = (c) => c.host === '127.0.0.1' && c.port === 54322
const FUSO = 'America/Sao_Paulo'
const SEGURAR_MS = 2000 // A segura a transação; o statement_timeout de authenticated no local é 8 s
const ATRASO_B_MS = 300 // B só dispara depois que A já está com a transação aberta
const ESPERA_MINIMA_MS = 1200 // B tem de ter esperado de verdade (com folga sobre SEGURAR_MS - ATRASO_B_MS)
const MARCA_EMAIL = 'concorrencia-%@teste.local'
const MARCA_SLUG = 'concorrencia-%'
const MARCA_CATEGORIA = 'Concorrência (teste)'
// A janela 09:00-17:59 é a marca das faixas criadas aqui; a grade de 30 min e o serviço de 60 min cabem até 17:00
const JANELA = ['09:00', '17:59']
const DETALHE_INDISPONIVEL = 'Esse horário acabou de ser reservado. Escolha outro abaixo.'

const dormir = (ms) => new Promise((r) => setTimeout(r, ms))

async function conectar() {
  if (!SEGURA(CONEXAO)) throw new Error('Recusado: este script só roda em 127.0.0.1:54322 (banco local do Supabase).')
  const c = new pg.Client(CONEXAO)
  await c.connect()
  return c
}

// Sessão da cliente como o PostgREST a abre: transação aberta, papel authenticated, JWT nas claims
async function sessaoCliente(uid) {
  const c = await conectar()
  await c.query('begin')
  await c.query('set local role authenticated')
  await c.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ sub: uid, role: 'authenticated', aal: 'aal1' })])
  return c
}

// Executa e devolve o resultado em vez de lançar: o erro de negócio é o que o teste quer ver
async function tentar(c, sql, params) {
  const t0 = Date.now()
  try {
    await c.query(sql, params)
    return { ok: true, ms: Date.now() - t0 }
  } catch (e) {
    return { ok: false, ms: Date.now() - t0, sqlstate: e.code, message: e.message, detail: e.detail }
  }
}

const chamarCriar = (c, servico, data, hora) =>
  tentar(c, 'select (public.criar_agendamento($1, $2, $3)).id', [servico, data, hora])

const fechar = async (c, comando) => {
  try {
    await c.query(comando)
  } catch {}
  await c.end()
}

// A executa e segura a transação aberta; B dispara no meio e fica bloqueada; depois A faz commit.
// `executar(sessao, quem)` devolve o resultado da tentativa; commit/rollback de B depende de ela ter dado certo.
async function corrida(sessaoA, sessaoB, executar) {
  try {
    const a = await executar(sessaoA, 'a')
    const seguro = dormir(SEGURAR_MS)
    await dormir(ATRASO_B_MS)
    const pb = executar(sessaoB, 'b')
    await seguro
    await sessaoA.query(a.ok ? 'commit' : 'rollback')
    const b = await pb
    await sessaoB.query(b.ok ? 'commit' : 'rollback')
    return { a, b }
  } finally {
    await Promise.all([fechar(sessaoA, 'rollback'), fechar(sessaoB, 'rollback')])
  }
}

async function main() {
  const adm = await conectar()
  const ts = Date.now()
  let seq = 0
  const resultados = []

  const limpar = async () => {
    const usuarias = `select id from auth.users where email like '${MARCA_EMAIL}'`
    // ordem das FKs: agendamentos (historico_status cai em cascata), fichas (consentimentos em cascata), contas, serviço, faixas, categoria
    await adm.query(`
      delete from public.agendamentos
        where servico_id in (select id from public.servicos where slug like '${MARCA_SLUG}')
           or cliente_id in (select id from public.clientes where user_id in (${usuarias}));
      delete from public.clientes where user_id in (${usuarias});
      delete from auth.users where email like '${MARCA_EMAIL}';
      delete from public.servicos where slug like '${MARCA_SLUG}';
      delete from public.faixas_atendimento where hora_inicio = '${JANELA[0]}' and hora_fim = '${JANELA[1]}';
      delete from public.categorias_servico where nome = '${MARCA_CATEGORIA}';`)
  }

  const novaUsuaria = async () => {
    seq += 1
    const { rows } = await adm.query('select testes.criar_usuaria($1, $2, $3) as id', [
      `concorrencia-${seq}-${ts}@teste.local`,
      `Teste Concorrencia ${seq}`,
      `1199999${String(seq).padStart(4, '0')}`,
    ])
    return rows[0].id
  }
  const fichaDe = async (uid) => (await adm.query('select id from public.clientes where user_id = $1', [uid])).rows[0].id
  const dia = async (dow) => (await adm.query(`select to_char(testes.proxima_data($1, 2), 'YYYY-MM-DD') as d`, [dow])).rows[0].d
  const inserirDireto = (c, cliente, servico, data, hora) =>
    tentar(
      c,
      `insert into public.agendamentos (cliente_id, servico_id, inicio, duracao_min, intervalo_min, origem, preco_centavos, prazo_cancelamento_horas)
       values ($1, $2, ($3::date + $4::time) at time zone '${FUSO}', 60, 15, 'site', 5000, 48)`,
      [cliente, servico, data, hora],
    )
  // confirmados do serviço no dia (ou só na hora, se vier)
  const contar = async (servico, data, hora) =>
    (
      await adm.query(
        `select count(*)::int as n from public.agendamentos
         where servico_id = $1 and status = 'confirmado'
           and (inicio at time zone '${FUSO}')::date = $2
           and ($3::time is null or (inicio at time zone '${FUSO}')::time = $3::time)`,
        [servico, data, hora ?? null],
      )
    ).rows[0].n

  const caso = async (nome, corpo) => {
    const falhas = []
    const evidencias = []
    const confere = (cond, msg) => {
      if (!cond) falhas.push(msg)
    }
    try {
      await corpo(confere, (e) => evidencias.push(e))
    } catch (e) {
      falhas.push(`exceção inesperada: ${e.message}`)
    }
    const passou = falhas.length === 0
    resultados.push(passou)
    console.log(`${passou ? 'PASS' : 'FAIL'}  ${nome}`)
    console.log(`      evidência: ${evidencias.join(' | ')}`)
    for (const f of falhas) console.log(`      falhou: ${f}`)
  }

  try {
    await limpar() // sobras de uma execução que caiu no meio
    const { rows: sobra } = await adm.query('select count(*)::int as n from public.faixas_atendimento')
    if (sobra[0].n > 0) {
      throw new Error('O banco local já tem faixa que não é deste script; rode `npm run db:reset:vazio` e tente de novo.')
    }

    const { rows: cat } = await adm.query('insert into public.categorias_servico (nome) values ($1) returning id', [MARCA_CATEGORIA])
    const { rows: srv } = await adm.query(
      `insert into public.servicos (slug, nome, nome_curto, duracao_min, preco_centavos, categoria_id)
       values ($1, 'Serviço de concorrência', 'Concorrência', 60, 5000, $2) returning id`,
      [`concorrencia-${ts}`, cat[0].id],
    )
    const servico = srv[0].id
    await adm.query(`insert into public.faixas_atendimento (data, hora_inicio, hora_fim) select d, $1, $2 from (select private.hoje() + g as d from generate_series(0, 60) g) x where extract(dow from d) between 1 and 5`, JANELA)
    const { rows: cfgRows } = await adm.query('select intervalo_min, passo_min, max_agendamentos_futuros from public.configuracoes')
    const cfg = cfgRows[0]
    console.log(`config: intervalo ${cfg.intervalo_min} min, grade ${cfg.passo_min} min, limite ${cfg.max_agendamentos_futuros} horários futuros\n`)

    const esperaBloqueada = (b, confere, evid) => {
      confere(b.ms >= ESPERA_MINIMA_MS, `B não esperou o lock (${b.ms} ms, mínimo ${ESPERA_MINIMA_MS})`)
      evid(`B esperou ${b.ms} ms`)
    }
    const erroIndisponivel = (b, confere, evid) => {
      confere(!b.ok && b.sqlstate === 'P0001' && b.message === 'HORARIO_INDISPONIVEL' && b.detail === DETALHE_INDISPONIVEL, `B deveria dar HORARIO_INDISPONIVEL, deu ${JSON.stringify(b)}`)
      evid(`B: ${b.sqlstate} ${b.message}`)
    }

    await caso('1. mesmo horário, duas clientes: só uma confirma', async (confere, evid) => {
      const d = await dia(1)
      const [ua, ub] = [await novaUsuaria(), await novaUsuaria()]
      const { a, b } = await corrida(await sessaoCliente(ua), await sessaoCliente(ub), (c) => chamarCriar(c, servico, d, '10:00'))
      confere(a.ok, `A deveria confirmar: ${JSON.stringify(a)}`)
      esperaBloqueada(b, confere, evid)
      erroIndisponivel(b, confere, evid)
      const n = await contar(servico, d, '10:00')
      confere(n === 1, `esperado 1 confirmado às 10:00, achei ${n}`)
      evid(`confirmados às 10:00: ${n}`)
    })

    await caso('2. horários sobrepostos (10:00 e 10:30, 60 min): só uma confirma', async (confere, evid) => {
      const d = await dia(2)
      const [ua, ub] = [await novaUsuaria(), await novaUsuaria()]
      const { a, b } = await corrida(await sessaoCliente(ua), await sessaoCliente(ub), (c, q) => chamarCriar(c, servico, d, q === 'a' ? '10:00' : '10:30'))
      confere(a.ok, `A deveria confirmar: ${JSON.stringify(a)}`)
      esperaBloqueada(b, confere, evid)
      erroIndisponivel(b, confere, evid)
      const n = await contar(servico, d)
      confere(n === 1, `esperado 1 confirmado no dia, achei ${n}`)
      evid(`confirmados no dia: ${n}`)
    })

    await caso('3. intervalo depois do atendimento: 11:00 recusado, 11:30 aceito', async (confere, evid) => {
      const d = await dia(3)
      const [ua, ub] = [await novaUsuaria(), await novaUsuaria()]
      const { a, b } = await corrida(await sessaoCliente(ua), await sessaoCliente(ub), (c, q) => chamarCriar(c, servico, d, q === 'a' ? '10:00' : '11:00'))
      confere(a.ok, `A deveria confirmar: ${JSON.stringify(a)}`)
      esperaBloqueada(b, confere, evid)
      erroIndisponivel(b, confere, evid)
      // a regra vem do que a API de horários lista (10:00 + 60 min + 15 min de intervalo, grade de 30 min => 11:30), não de palpite
      const { rows } = await adm.query('select hora from public.horarios_disponiveis($1, $2, $2)', [servico, d])
      const horas = rows.map((r) => r.hora)
      confere(!horas.includes('11:00') && !horas.includes('10:30') && horas.includes('11:30'), `lista inesperada: ${horas.join(' ')}`)
      evid(`horarios_disponiveis a partir das 10:00: ${horas.filter((h) => h >= '10:00' && h <= '12:00').join(' ')}`)
      const terceiro = await (async () => {
        const c = await sessaoCliente(ub)
        try {
          const r = await chamarCriar(c, servico, d, '11:30')
          await c.query(r.ok ? 'commit' : 'rollback')
          return r
        } finally {
          await fechar(c, 'rollback')
        }
      })()
      confere(terceiro.ok, `11:30 deveria ser aceito: ${JSON.stringify(terceiro)}`)
      evid(`11:30 depois: ${terceiro.ok ? 'ok' : terceiro.message}`)
      const [n1100, nDia] = [await contar(servico, d, '11:00'), await contar(servico, d)]
      confere(n1100 === 0 && nDia === 2, `esperado 0 às 11:00 e 2 no dia, achei ${n1100} e ${nDia}`)
      evid(`confirmados às 11:00: ${n1100}, no dia: ${nDia}`)
    })

    await caso('4. insert direto sem RPC e sem advisory lock: a EXCLUDE barra com 23P01', async (confere, evid) => {
      const d = await dia(4)
      const [fa, fb] = [await fichaDe(await novaUsuaria()), await fichaDe(await novaUsuaria())]
      const [ca, cb] = [await conectar(), await conectar()]
      await ca.query('begin')
      await cb.query('begin')
      const { a, b } = await corrida(ca, cb, (c, q) => inserirDireto(c, q === 'a' ? fa : fb, servico, d, '10:00'))
      confere(a.ok, `A deveria inserir: ${JSON.stringify(a)}`)
      confere(!b.ok && b.sqlstate === '23P01', `B deveria dar 23P01, deu ${JSON.stringify(b)}`)
      esperaBloqueada(b, confere, evid)
      evid(`B: ${b.ok ? 'inseriu' : b.sqlstate}`)
      const n = await contar(servico, d, '10:00')
      confere(n === 1, `esperado 1 confirmado às 10:00, achei ${n}`)
      evid(`confirmados às 10:00: ${n}`)
    })

    await caso('5. mesma cliente, dois horários livres em paralelo, a 1 do limite: só um passa', async (confere, evid) => {
      const d = await dia(5)
      const max = cfg.max_agendamentos_futuros
      const uid = await novaUsuaria()
      const ficha = await fichaDe(uid)
      // max - 1 horários futuros já marcados, bem longe do dia do teste (insert direto não olha o horizonte)
      for (let i = 0; i < max - 1; i++) {
        const r = await adm.query(
          `select to_char(((now() at time zone '${FUSO}')::date + $1::int), 'YYYY-MM-DD') as d`,
          [100 + i],
        )
        const ins = await inserirDireto(adm, ficha, servico, r.rows[0].d, '10:00')
        if (!ins.ok) throw new Error(`não consegui preparar os horários prévios: ${ins.message}`)
      }
      const { a, b } = await corrida(await sessaoCliente(uid), await sessaoCliente(uid), (c, q) => chamarCriar(c, servico, d, q === 'a' ? '14:00' : '16:00'))
      confere(a.ok, `A deveria confirmar: ${JSON.stringify(a)}`)
      esperaBloqueada(b, confere, evid)
      const detalhe = `Você já tem ${max} horários marcados. Fale com a Rachel para marcar mais.`
      confere(!b.ok && b.sqlstate === 'P0001' && b.message === 'LIMITE_AGENDAMENTOS' && b.detail === detalhe, `B deveria dar LIMITE_AGENDAMENTOS, deu ${JSON.stringify(b)}`)
      evid(`B: ${b.sqlstate} ${b.message}`)
      const { rows } = await adm.query(`select count(*)::int as n from public.agendamentos where cliente_id = $1 and status = 'confirmado' and inicio > now()`, [ficha])
      confere(rows[0].n === max, `esperado ${max} futuros confirmados, achei ${rows[0].n}`)
      evid(`futuros confirmados da cliente: ${rows[0].n} (limite ${max})`)
    })
  } finally {
    // sempre apaga, mesmo se um caso lançar; se a limpeza falhar o erro aparece e o próximo início tenta de novo
    try {
      await limpar()
    } catch (e) {
      console.error(`ERRO ao limpar a massa de teste: ${e.message}`)
      resultados.push(false)
    }
    await adm.end()
  }

  const falharam = resultados.filter((r) => !r).length
  console.log(`\n${resultados.length - falharam}/${resultados.length} passaram`)
  return falharam === 0 ? 0 : 1
}

main().then(
  (codigo) => process.exit(codigo),
  (e) => {
    console.error(`ERRO: ${e.message}`)
    process.exit(1)
  },
)
