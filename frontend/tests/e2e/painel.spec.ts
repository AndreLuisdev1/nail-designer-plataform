import {expect, test, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
  consultar,
  criarAdminApi,
  criarContaApi,
  digitarCodigo as digitar,
  entrarNoPainel,
  esperarAnimacoes,
  livres,
  reservarApi,
  senhaNoPainel as senha,
} from './ajudantes';
import {formatarDataLonga} from '../../app/features/agendamento/lib/agenda';
import {codigoTotp} from './totp';

const DIA = 24 * 60 * 60 * 1000;

const naCasca = (page: Page) => expect(page.getByRole('navigation', {name: 'Painel'})).toBeVisible();
const guardado = (page: Page) => page.evaluate(() => Object.keys(localStorage).sort());

async function entrarComFator(page: Page) {
  const admin = await criarAdminApi();
  await entrarNoPainel(page, admin);
  return {email: admin.email, segredo: admin.segredo!};
}

test('administradora sem fator ativa o código na tela e entra; recarregar não pede senha', async ({page}) => {
  const {email} = await criarAdminApi({comFator: false});
  await senha(page, email);
  await expect(page.getByRole('heading', {name: 'Ativar o código'})).toBeVisible();
  await expect(page.getByRole('img', {name: /QR code/})).toBeVisible();
  await esperarAnimacoes(page);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
  const segredo = (await page.getByTestId('segredo-totp').textContent())!;
  await digitar(page, segredo, 'Ativar e entrar');
  await naCasca(page);
  await expect(page.getByRole('heading', {name: 'Agenda'})).toBeVisible();

  await page.reload();
  await naCasca(page);
  await expect(page.getByRole('heading', {name: 'Entrar no painel'})).toHaveCount(0);
  // a visita à agenda foi gravada ao recarregar (pagehide)
  expect(await guardado(page)).toEqual(['painel-entrou-em', 'painel-sessao', 'painel-ultima-visita']);
});

test('código errado mostra a mensagem e deixa tentar de novo', async ({page}) => {
  const {email, segredo} = await criarAdminApi();
  await senha(page, email);
  const certo = codigoTotp(segredo!);
  const errado = certo === '000000' ? '000001' : '000000';
  await page.getByLabel('Código').fill(errado);
  await page.getByRole('button', {name: 'Verificar'}).click();
  await expect(page.getByRole('alert')).toHaveText('Código inválido ou vencido. Tente de novo.');
  await expect(page.getByLabel('Código')).toBeEditable();
  await digitar(page, segredo!, 'Verificar');
  await naCasca(page);
});

test('sessão com 8 dias no aparelho pede a senha de novo e apaga o que guardou', async ({page}) => {
  await entrarComFator(page);
  await page.evaluate((t) => localStorage.setItem('painel-entrou-em', String(t)), Date.now() - 8 * DIA);
  await page.reload();
  await expect(page.getByRole('heading', {name: 'Entrar no painel'})).toBeVisible();
  expect(await guardado(page)).toEqual(['painel-ultima-visita']); // gravada ao recarregar; é só um instante
});

test('cliente comum vê o aviso já na senha, sem ser levada a ativar código', async ({page}) => {
  const pedidos: string[] = [];
  page.on('request', (r) => pedidos.push(r.url()));
  const {email} = await criarContaApi();
  await senha(page, email);
  await expect(page.getByText('Acesso só da administradora.')).toBeVisible();
  await expect(page.getByRole('navigation', {name: 'Painel'})).toHaveCount(0);
  expect(pedidos.filter((u) => u.includes('/factors') || u.includes('agenda_admin'))).toEqual([]);
  expect(await guardado(page)).toEqual([]);
});

test('senha sem o código não deixa nada no aparelho: recarregar no passo do código volta à senha', async ({page}) => {
  const {email} = await criarAdminApi();
  await senha(page, email);
  await expect(page.getByRole('heading', {name: 'Código do aplicativo'})).toBeVisible();
  expect(await guardado(page)).toEqual([]);
  await page.reload();
  await expect(page.getByRole('heading', {name: 'Entrar no painel'})).toBeVisible();
  expect(await guardado(page)).toEqual([]);
});

test('Sair volta para a entrada e limpa o armazenamento', async ({page}) => {
  await entrarComFator(page);
  await page.getByRole('button', {name: 'Sair'}).click();
  await expect(page.getByRole('heading', {name: 'Entrar no painel'})).toBeVisible();
  expect(await guardado(page)).toEqual(['painel-ultima-visita']); // a data da visita é a única sobra
  await page.reload();
  await expect(page.getByRole('heading', {name: 'Entrar no painel'})).toBeVisible();
});

// ---- Agenda ----

const nomeUnico = () => `Ana ${Math.random().toString(36).slice(2, 8).replace(/\d/g, 'x')}`;

/** Uma reserva do site para uma cliente nova, no primeiro horário livre. */
async function reservaDoSite() {
  const nome = nomeUnico();
  const {token} = await criarContaApi(nome);
  const h = (await livres('gel'))[0]!;
  expect((await reservarApi(token, 'gel', h)).status).toBe(200);
  return {nome, h};
}

/** A semana mostrada começa em hoje: anda até a reserva aparecer. */
async function ate(page: Page, nome: string, sentido: 'anterior' | 'seguinte') {
  for (let i = 0; i < 4; i++) {
    try {
      await expect(page.getByText(nome).first()).toBeVisible({timeout: 3000});
      return page.getByRole('listitem').filter({hasText: nome});
    } catch {
      await page.getByRole('button', {name: `Semana ${sentido}`}).click();
    }
  }
  throw new Error(`reserva de ${nome} não apareceu`);
}

test('agenda mostra a reserva do site no dia certo, com nome e celular', async ({page}) => {
  const {nome, h} = await reservaDoSite();
  await entrarNoPainel(page, await criarAdminApi());
  const item = await ate(page, nome, 'seguinte');
  await expect(item).toContainText('12996579458');
  await expect(item.getByRole('link', {name: '12996579458'})).toHaveAttribute('href', 'https://wa.me/5512996579458');
  await expect(item).toContainText('Situação: Confirmado');
  const dia = page.locator('section').filter({has: page.getByRole('heading', {name: formatarDataLonga(h.data)})});
  await expect(dia.getByText(nome)).toBeVisible();
  await esperarAnimacoes(page);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
});

test('marcar concluído numa reserva passada muda a situação no banco', async ({page}) => {
  const nome = nomeUnico();
  await criarContaApi(nome);
  const [{id}] = await consultar<{id: string}>('select id from public.clientes where nome = $1', [nome]);
  // Horário sorteado nos últimos dias: se bater em outra reserva (a EXCLUDE recusa), sorteia de novo.
  let ag: {id: string} | undefined;
  for (let t = 0; t < 5 && !ag; t++) {
    [ag] = await consultar<{id: string}>(
      `insert into public.agendamentos (cliente_id, servico_id, inicio, duracao_min, intervalo_min, origem, preco_centavos, prazo_cancelamento_horas)
       values ($1, (select id from public.servicos limit 1), now() - interval '2 hours' - (random() * 5000)::int * interval '1 minute', 60, 0, 'manual', 10000, 24)
       on conflict do nothing returning id`,
      [id],
    );
  }
  await entrarNoPainel(page, await criarAdminApi());
  const item = await ate(page, nome, 'anterior');
  await item.getByRole('button', {name: 'Marcar concluído'}).click();
  await expect(item).toContainText('Situação: Concluído');
  expect((await consultar('select status from public.agendamentos where id = $1', [ag!.id]))[0]).toEqual({status: 'concluido'});
});

test('cancelar pede confirmação, aceita motivo e o grava no histórico', async ({page}) => {
  const {nome} = await reservaDoSite();
  await entrarNoPainel(page, await criarAdminApi());
  const item = await ate(page, nome, 'seguinte');
  await item.getByRole('button', {name: 'Cancelar reserva'}).click();
  await expect(item).toContainText('Situação: Confirmado'); // ainda não cancelou
  const campo = item.getByLabel('Motivo do cancelamento (opcional)');
  await expect(campo).toBeFocused();
  await campo.fill('Cliente desistiu');
  await item.getByRole('button', {name: 'Confirmar cancelamento'}).click();
  await expect(item).toContainText('Situação: Cancelado');
  const h = await consultar(
    `select h.motivo from public.historico_status h join public.agendamentos a on a.id = h.agendamento_id
     join public.clientes c on c.id = a.cliente_id where c.nome = $1 and h.status_novo = 'cancelado'`,
    [nome],
  );
  expect(h).toEqual([{motivo: 'Cliente desistiu'}]);
});

test('reserva nova desde a última visita ganha "Nova" e perde depois de sair da agenda e voltar', async ({page, context}) => {
  const admin = await criarAdminApi();
  await entrarNoPainel(page, admin);
  await page.evaluate(() => localStorage.setItem('painel-ultima-visita', new Date(Date.now() - 60_000).toISOString()));
  const {nome} = await reservaDoSite();
  // Aba nova: recarregar gravaria a visita (pagehide) antes de ler o valor antigo.
  const aba = await context.newPage();
  await aba.goto('/painel');
  const item = await ate(aba, nome, 'seguinte');
  await expect(item.getByText('Nova', {exact: true})).toBeVisible();

  await aba.evaluate(() => (window as unknown as {useNuxtApp: () => {$router: {push: (r: string) => void}}}).useNuxtApp().$router.push('/'));
  await expect(aba.getByRole('heading', {name: 'Agenda'})).toHaveCount(0);
  await aba.goBack();
  const depois = await ate(aba, nome, 'seguinte');
  await expect(depois.getByText('Nova', {exact: true})).toHaveCount(0);
});

test('fechar a aba grava a visita: ao voltar, a reserva anterior não é mais "Nova"', async ({page, context}) => {
  await entrarNoPainel(page, await criarAdminApi());
  await page.evaluate(() => localStorage.setItem('painel-ultima-visita', new Date(Date.now() - 60_000).toISOString()));
  const {nome} = await reservaDoSite();
  const aba = await context.newPage();
  await aba.goto('/painel');
  await expect((await ate(aba, nome, 'seguinte')).getByText('Nova', {exact: true})).toBeVisible();
  await aba.close(); // pagehide, sem desmontar a tela como na navegação interna
  const outra = await context.newPage();
  await outra.goto('/painel');
  await expect((await ate(outra, nome, 'seguinte')).getByText('Nova', {exact: true})).toHaveCount(0);
});

test('"concluído" e "faltou" não aparecem para reserva que ainda não começou; cancelar sim', async ({page}) => {
  const {nome} = await reservaDoSite();
  await entrarNoPainel(page, await criarAdminApi());
  const item = await ate(page, nome, 'seguinte');
  await expect(item.getByRole('button', {name: 'Cancelar reserva'})).toBeVisible();
  await expect(item.getByRole('button', {name: /Marcar (concluído|faltou)/})).toHaveCount(0);
});
