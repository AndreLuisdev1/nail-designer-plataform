import {expect, type Locator, type Page} from '@playwright/test';
import pg from 'pg';
import {codigoTotp} from './totp';

export const SENHA = 'senha-de-teste-123';

/** E-mail que nunca repete: as contas criadas ficam no banco local entre as rodadas. */
export const emailNovo = () => `teste+${Date.now()}-${Math.random().toString(36).slice(2, 8)}@exemplo.com`;

export const DIA_LIVRE =
  '[role=application] [role=button]:not([data-disabled]):not([data-unavailable]):not([data-outside-view])';

/** Abre o agendamento de um serviço e escolhe o primeiro dia e horário livres, parando em "Seus dados". */
export async function irParaOsDados(page: Page, servico = 'gel') {
  await page.goto(`/agendar?servico=${servico}`);
  await page
    .locator(DIA_LIVRE)
    .first()
    .click();
  await page
    .getByRole('group', {name: /Horários livres em/})
    .getByRole('button')
    .first()
    .click();
  await page.getByRole('button', {name: 'Continuar'}).click();
  await expect(page.getByRole('heading', {name: 'Seus dados'})).toBeVisible();
}

/** Na etapa "Seus dados": cria a conta (aba "Primeira vez") e deixa o assistente na revisão. */
export async function cadastrarNaEtapa(
  page: Page,
  dados: {nome?: string; email?: string; celular?: string} = {},
) {
  await page.getByRole('textbox', {name: /^Nome/}).fill(dados.nome ?? 'Ana Souza');
  await page.getByRole('textbox', {name: /^E-mail/}).fill(dados.email ?? emailNovo());
  await page.getByRole('textbox', {name: /^Celular/}).fill(dados.celular ?? '(11) 98765-4321');
  await page.getByLabel(/^Senha/).fill(SENHA);
  await page.getByRole('checkbox', {name: /Li e aceito/}).check();
  await page.getByRole('button', {name: 'Criar conta e continuar'}).click();
  await expect(page.getByRole('heading', {name: 'Confira e confirme'})).toBeVisible();
}

// Acesso direto à API (a mesma que o site usa), para montar o cenário e conferir o que o banco guardou.
const API = process.env.NUXT_PUBLIC_SUPABASE_URL!;
const CHAVE = process.env.NUXT_PUBLIC_SUPABASE_ANON_KEY!;

async function api(caminho: string, corpo?: unknown, token?: string) {
  const r = await fetch(`${API}${caminho}`, {
    method: corpo === undefined ? 'GET' : 'POST',
    headers: {apikey: CHAVE, Authorization: `Bearer ${token ?? CHAVE}`, 'Content-Type': 'application/json'},
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  return {status: r.status, json: await r.json().catch(() => null)};
}

/** Consulta direto no banco local (o que a API não mostra: conta apagada, ficha anonimizada). */
export async function consultar<T extends pg.QueryResultRow>(sql: string, params: unknown[] = []) {
  const db = new pg.Client({connectionString: 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'});
  await db.connect();
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.end();
  }
}

export type Livre = {data: string; hora: string; inicio: string};

/** Horários livres de um serviço, do mais cedo ao mais tarde: o primeiro é o que a tela mostra de início. */
export async function livres(slug: string): Promise<Livre[]> {
  const s = await api(`/rest/v1/servicos?slug=eq.${slug}&select=id`);
  const r = await api('/rest/v1/rpc/horarios_disponiveis', {p_servico_id: s.json[0].id});
  return (r.json as Livre[]).sort((a, b) => a.data.localeCompare(b.data) || a.hora.localeCompare(b.hora));
}

/** Botão "Segure para…": aperta e só solta depois de o preenchimento completar (--duration-hold, 1 s). */
export const segurar = (botao: Locator) => botao.click({delay: 1300});

/** Navega pelo menu (sem recarregar a página: a sessão em memória continua). */
export async function irPeloMenu(page: Page, nome: string) {
  const menu = page.getByRole('button', {name: 'Menu'});
  if (await menu.isVisible()) await menu.click(); // no celular a navegação fica no menu
  await page.getByRole('link', {name: nome, exact: true}).first().click();
}

/** Conta nova criada direto no Auth (sem tela), como o site faz: aceites no cadastro, nome e celular na ficha. */
export async function criarContaApi(nome = 'Bia Costa') {
  const email = emailNovo();
  const r = await api('/auth/v1/signup', {
    email,
    password: SENHA,
    data: {aceite_termos: true},
  });
  const token = r.json.access_token as string;
  const ficha = await api(
    '/rest/v1/rpc/atualizar_meus_dados',
    {p_nome: nome, p_celular: '11987654321'},
    token,
  );
  expect(ficha.status).toBe(200);
  return {email, token};
}

/**
 * Administradora local: conta nova, linha em private.admins (pelo pg, como no roteiro de produção) e, com fator,
 * o TOTP já ativado pela API. Sem fator, `segredo` é null e a tela de ativação do painel é que o cria.
 */
export async function criarAdminApi(opcoes: {comFator?: boolean} = {}): Promise<{email: string; segredo: string | null}> {
  const email = emailNovo();
  const r = await api('/auth/v1/signup', {email, password: SENHA, data: {aceite_termos: true}});
  const token = r.json.access_token as string;
  await consultar('insert into private.admins (user_id) values ($1)', [r.json.user.id]);
  if (opcoes.comFator === false) return {email, segredo: null};
  const fator = await api('/auth/v1/factors', {factor_type: 'totp', issuer: 'teste'}, token);
  expect(fator.status).toBe(200);
  const desafio = await api(`/auth/v1/factors/${fator.json.id}/challenge`, {}, token);
  const segredo = fator.json.totp.secret as string;
  const ok = await api(
    `/auth/v1/factors/${fator.json.id}/verify`,
    {challenge_id: desafio.json.id, code: codigoTotp(segredo)},
    token,
  );
  expect(ok.status).toBe(200);
  return {email, segredo};
}

/** Entrada por senha direto no Auth: o status e o código de erro dizem se a conta ainda existe. */
export async function tentarEntrarApi(email: string, senha = SENHA) {
  const r = await api('/auth/v1/token?grant_type=password', {email, password: senha});
  return {status: r.status, codigo: r.json?.error_code as string | undefined};
}

/** Sessão completa (para conferir o que acontece com ela depois) e a renovação pelo refresh token. */
export async function sessaoApi(email: string) {
  const r = await api('/auth/v1/token?grant_type=password', {email, password: SENHA});
  return r.json as {access_token: string; refresh_token: string};
}

export const renovarApi = async (refresh_token: string) =>
  (await api('/auth/v1/token?grant_type=refresh_token', {refresh_token})).status;

export const redefinirSenhaApi = async (cliente_id: string, token?: string) =>
  (await api('/functions/v1/redefinir-senha', {cliente_id}, token)).status;

export async function entrarApi(email: string) {
  const r = await api('/auth/v1/token?grant_type=password', {email, password: SENHA});
  return r.json.access_token as string;
}

export async function reservarApi(token: string, slug: string, h: Livre) {
  const s = await api(`/rest/v1/servicos?slug=eq.${slug}&select=id`);
  return api(
    '/rest/v1/rpc/criar_agendamento',
    {p_servico_id: s.json[0].id, p_data: h.data, p_hora: h.hora},
    token,
  );
}

export const meusAgendamentos = async (token: string) =>
  (await api('/rest/v1/meus_agendamentos?select=servico_nome,inicio,status', undefined, token)).json as {
    servico_nome: string;
    inicio: string;
    status: string;
  }[];

export const consentimentosPromocoes = async (token: string) =>
  (
    await api(
      '/rest/v1/consentimentos?select=concedido&tipo=eq.promocoes_email&order=registrado_em,id',
      undefined,
      token,
    )
  ).json as {concedido: boolean}[];

/**
 * O axe lê a cor já misturada com a opacidade: com a entrada (fade) ou uma transição de cor no meio do caminho, um
 * texto correto parece de baixo contraste. Animação terminada com `fill: both` continua em getAnimations(), por isso
 * só `running` e `pending` contam.
 */
export const esperarAnimacoes = (page: Page) =>
  page.waitForFunction(() =>
    document.getAnimations().every((a) => a.playState !== 'running' && a.playState !== 'pending'),
  );

/** Painel: e-mail e senha na tela de entrada. */
export async function senhaNoPainel(page: Page, email: string) {
  await page.goto('/painel');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(SENHA);
  await page.getByRole('button', {name: 'Entrar', exact: true}).click();
}

/** O mesmo código não vale duas vezes na mesma janela de 30 s: espera a próxima se for o caso. */
export async function digitarCodigo(page: Page, segredo: string, botao: string, anterior?: string) {
  let codigo = codigoTotp(segredo);
  if (codigo === anterior) {
    await page.waitForTimeout(30_000 - (Date.now() % 30_000) + 500);
    codigo = codigoTotp(segredo);
  }
  await page.getByLabel('Código').fill(` ${codigo.slice(0, 3)} ${codigo.slice(3)} `); // com espaços, de propósito
  await page.getByRole('button', {name: botao}).click();
  return codigo;
}

/** Entra no painel com senha e código e espera a casca. */
export async function entrarNoPainel(page: Page, admin: {email: string; segredo: string | null}) {
  await senhaNoPainel(page, admin.email);
  await expect(page.getByRole('heading', {name: 'Código do aplicativo'})).toBeVisible();
  await digitarCodigo(page, admin.segredo!, 'Verificar');
  await expect(page.getByRole('navigation', {name: 'Painel'})).toBeVisible();
}

/** Campo de hora do painel: abre o seletor e escolhe a hora e os minutos ("14:30"). */
export async function escolherHora(page: Page, rotulo: string, valor: string) {
  const [h, m] = valor.split(':');
  await page.getByLabel(rotulo, {exact: true}).click();
  const seletor = page.getByRole('dialog');
  await seletor.getByRole('button', {name: `${h} horas`}).click();
  await seletor.getByRole('button', {name: `${m} minutos`}).click();
  await expect(seletor).toBeHidden();
}
