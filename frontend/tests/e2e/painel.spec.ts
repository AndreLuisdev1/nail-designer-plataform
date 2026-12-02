import {expect, test, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {criarAdminApi, criarContaApi, esperarAnimacoes, SENHA} from './ajudantes';
import {codigoTotp} from './totp';

const DIA = 24 * 60 * 60 * 1000;

async function senha(page: Page, email: string) {
  await page.goto('/painel');
  await page.getByLabel('E-mail').fill(email);
  await page.getByLabel('Senha').fill(SENHA);
  await page.getByRole('button', {name: 'Entrar', exact: true}).click();
}

/** O mesmo código não vale duas vezes na mesma janela de 30 s: espera a próxima se for o caso. */
async function digitar(page: Page, segredo: string, botao: string, anterior?: string) {
  let codigo = codigoTotp(segredo);
  if (codigo === anterior) {
    await page.waitForTimeout(30_000 - (Date.now() % 30_000) + 500);
    codigo = codigoTotp(segredo);
  }
  await page.getByLabel('Código').fill(` ${codigo.slice(0, 3)} ${codigo.slice(3)} `); // com espaços, de propósito
  await page.getByRole('button', {name: botao}).click();
  return codigo;
}

const naCasca = (page: Page) => expect(page.getByRole('navigation', {name: 'Painel'})).toBeVisible();
const guardado = (page: Page) => page.evaluate(() => Object.keys(localStorage).sort());

async function entrarComFator(page: Page) {
  const {email, segredo} = await criarAdminApi();
  await senha(page, email);
  await expect(page.getByRole('heading', {name: 'Código do aplicativo'})).toBeVisible();
  await digitar(page, segredo!, 'Verificar');
  await naCasca(page);
  return {email, segredo: segredo!};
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
  expect(await guardado(page)).toEqual(['painel-entrou-em', 'painel-sessao']);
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
  expect(await guardado(page)).toEqual([]);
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
  expect(await guardado(page)).toEqual([]);
  await page.reload();
  await expect(page.getByRole('heading', {name: 'Entrar no painel'})).toBeVisible();
});
