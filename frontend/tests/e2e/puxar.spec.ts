import {expect, test, type Page} from '@playwright/test';
import {criarAdminApi, criarContaApi, entrarNoPainel, irParaOsDados, irPeloMenu, SENHA} from './ajudantes';

// O gesto é só do toque: com ponteiro fino o componente nem escuta.
test.skip(({isMobile}) => !isMobile, 'puxe para atualizar só existe no toque');

/** Com o topo da página à vista, arrasta o dedo para baixo, passando do limiar, e solta. */
async function puxar(page: Page) {
  await page.evaluate(() => scrollTo(0, 0));
  const cdp = await page.context().newCDPSession(page);
  const dedo = (type: 'touchStart' | 'touchMove' | 'touchEnd', y?: number) =>
    cdp.send('Input.dispatchTouchEvent', {type, touchPoints: y === undefined ? [] : [{x: 200, y}]});
  await dedo('touchStart', 200);
  for (let y = 230; y <= 440; y += 30) await dedo('touchMove', y);
  await dedo('touchEnd');
}

async function puxarERecarregar(page: Page) {
  const carga = page.waitForEvent('load');
  await puxar(page);
  await carga;
}

/** A marca vive só na memória da página: se sumir, houve recarga. */
async function puxarSemRecarregar(page: Page) {
  await page.evaluate(() => ((window as unknown as {semRecarga: boolean}).semRecarga = true));
  await puxar(page);
  await page.waitForTimeout(500); // tempo de uma recarga começar, se fosse haver
  expect(await page.evaluate(() => (window as unknown as {semRecarga?: boolean}).semRecarga)).toBe(true);
}

test('numa página só de leitura, puxar recarrega', async ({page}) => {
  await page.goto('/servicos');
  await expect(page.locator('[data-slot=skeleton]')).toHaveCount(0);
  await puxarERecarregar(page);
});

test('no agendamento, puxar não apaga o que a cliente preencheu', async ({page}) => {
  await irParaOsDados(page, 'remocao');
  const nome = page.getByRole('textbox', {name: /^Nome/});
  await nome.fill('Ana Souza');
  await puxarSemRecarregar(page);
  await expect(nome).toHaveValue('Ana Souza');
});

test('com a cliente conectada, puxar não derruba a sessão, em nenhuma página', async ({page}) => {
  const {email} = await criarContaApi();
  await page.goto('/meus-agendamentos');
  await page.getByRole('textbox', {name: /^E-mail/}).fill(email);
  await page.getByLabel(/^Senha/).fill(SENHA);
  await page.getByRole('button', {name: 'Entrar e continuar'}).click();
  await expect(page.getByRole('button', {name: 'Sair', exact: true})).toBeVisible();
  await irPeloMenu(page, 'Serviços');
  await expect(page.getByRole('heading', {level: 1})).toHaveText(/Serviços/);
  await puxarSemRecarregar(page);
});

test('no painel, puxar atualiza a agenda, mas não apaga o que a Rachel está digitando', async ({page}) => {
  await entrarNoPainel(page, await criarAdminApi());
  await expect(page.getByRole('heading', {name: 'Agenda'})).toBeVisible();
  await expect(page.locator('[data-slot=skeleton]')).toHaveCount(0);
  await puxarERecarregar(page);
  await expect(page.getByRole('navigation', {name: 'Painel'})).toBeVisible();

  await irPeloMenu(page, 'Marcar');
  await expect(page.locator('#marcar-servico')).toBeVisible();
  await puxarSemRecarregar(page);
});
