import {expect, test} from '@playwright/test';

test('serviços: falha de rede mostra "Tentar de novo" e, ao tentar, mostra os serviços', async ({page}) => {
  const rota = '**/rest/v1/servicos*';
  await page.route(rota, (r) => r.abort());
  await page.goto('/servicos');
  const tentar = page.getByRole('button', {name: 'Tentar de novo'});
  // O supabase-js tenta de novo a leitura que falha na rede (com espera); só depois o erro aparece.
  await expect(tentar).toBeVisible({timeout: 20_000});
  await expect(page.locator('[data-slot=skeleton]')).toHaveCount(0); // nunca esqueleto eterno

  await page.unroute(rota);
  await tentar.click();
  await expect(page.getByRole('heading', {name: 'Alongamento', level: 2, exact: true})).toBeVisible();
  await expect(page.getByText('Alongamento em gel')).toBeVisible();
  await expect(tentar).toBeHidden();
});

const DIAS_ABERTOS =
  '[role=application] [role=button]:not([data-disabled]):not([data-unavailable]):not([data-outside-view])';

test('horários: falha de rede na etapa de horários mostra "Tentar de novo" e, ao tentar, mostra o calendário', async ({
  page,
}) => {
  const rota = '**/rpc/horarios_disponiveis';
  await page.route(rota, (r) => r.abort());
  await page.goto('/agendar');
  await page.getByRole('radio', {name: /Alongamento em gel/}).check();
  await page.getByRole('button', {name: 'Continuar'}).click();
  const tentar = page.getByRole('button', {name: 'Tentar de novo'});
  await expect(tentar).toBeVisible();
  await expect(page.getByText('Não foi possível carregar os horários')).toBeVisible();
  await expect(page.locator('[data-slot=skeleton]')).toHaveCount(0); // nunca esqueleto eterno

  await page.unroute(rota);
  await tentar.click();
  await expect(page.locator(DIAS_ABERTOS).first()).toBeVisible();
  await expect(tentar).toBeHidden();
});

test('horários: link com horário e falha de rede mostra o erro (não esqueleto) e, ao tentar, abre nos dados', async ({
  page,
}) => {
  const rota = '**/rpc/horarios_disponiveis';
  await page.goto('/agendar?servico=gel');
  const dia = page.locator(DIAS_ABERTOS).first();
  await dia.click();
  const data = await dia.getAttribute('data-value');
  const hora = (await page
    .getByRole('group', {name: /Horários livres em/})
    .getByRole('button')
    .first()
    .textContent())!.trim();

  await page.route(rota, (r) => r.abort());
  await page.goto(`/agendar?servico=gel&data=${data}&hora=${hora}`);
  const tentar = page.getByRole('button', {name: 'Tentar de novo'});
  await expect(tentar).toBeVisible();
  await expect(page.locator('[data-slot=skeleton]')).toHaveCount(0);
  await page.unroute(rota);
  await tentar.click();
  await expect(page.getByRole('heading', {name: 'Seus dados'})).toBeVisible();
});

test('horários: link com serviço, dia e horário reais abre direto nos dados', async ({page}) => {
  await page.goto('/agendar?servico=gel');
  const dia = page.locator(DIAS_ABERTOS).first();
  await dia.click();
  const data = await dia.getAttribute('data-value');
  const horas = page.getByRole('group', {name: /Horários livres em/}).getByRole('button');
  const hora = (await horas.first().textContent())!.trim();

  await page.goto(`/agendar?servico=gel&data=${data}&hora=${hora}`);
  await expect(page.getByRole('heading', {name: 'Seus dados'})).toBeVisible();
  // Só o horário muda: o dia continua marcado ao voltar.
  await page.goto(`/agendar?servico=gel&data=${data}&hora=03:07`);
  await expect(page.getByRole('heading', {name: 'Escolha o dia e o horário'})).toBeVisible();
  await expect(page.locator('[aria-pressed="true"]')).toHaveCount(0);
  await expect(page.getByRole('group', {name: /Horários livres em/})).toBeVisible();
});

test('horários: sem nenhum livre, mostra o aviso com o link do WhatsApp', async ({page}) => {
  // O navegador faz um pedido de checagem (OPTIONS) antes do POST: as duas respostas precisam do CORS.
  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': '*',
  };
  await page.route('**/rpc/horarios_disponiveis', (r) =>
    r.request().method() === 'OPTIONS'
      ? r.fulfill({status: 204, headers: cors})
      : r.fulfill({status: 200, headers: cors, contentType: 'application/json', body: '[]'}),
  );
  await page.goto('/agendar?servico=gel');
  await expect(page.getByText('Não há horários livres agora.')).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', {name: 'Fale com a Rachel'})).toHaveAttribute(
    'href',
    /^https:\/\/wa\.me\//,
  );
  await expect(page.locator('[role=application]')).toHaveCount(0);
});

test('serviços: lista vazia mostra o aviso com o WhatsApp, sem esqueleto, nas três telas', async ({page}) => {
  const cors = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': '*',
    'access-control-allow-methods': '*',
  };
  await page.route('**/rest/v1/servicos*', (r) =>
    r.request().method() === 'OPTIONS'
      ? r.fulfill({status: 204, headers: cors})
      : r.fulfill({status: 200, headers: cors, contentType: 'application/json', body: '[]'}),
  );
  for (const caminho of ['/', '/servicos', '/agendar']) {
    await page.goto(caminho);
    const aviso = page.getByRole('main').getByText('Nenhum serviço disponível no momento.');
    await expect(aviso.first()).toBeVisible();
    await expect(page.locator('[data-slot=skeleton]')).toHaveCount(0);
    await expect(
      page.getByRole('main').getByRole('link', {name: 'Fale com a Rachel'}).first(),
    ).toHaveAttribute('href', /^https:\/\/wa\.me\//);
  }
  await page.goto('/');
  await expect(page.getByText('Nenhum serviço disponível no momento.')).toHaveCount(2); // chooser e lista da página inicial
});

test('contato: falha de rede no expediente mostra "Tentar de novo" e, ao tentar, mostra os horários', async ({
  page,
}) => {
  const rota = '**/rest/v1/expediente*';
  await page.route(rota, (r) => r.abort());
  await page.goto('/contato');
  const tentar = page.getByRole('button', {name: 'Tentar de novo'});
  await expect(tentar).toBeVisible({timeout: 20_000});
  await expect(page.locator('[data-slot=skeleton]')).toHaveCount(0);

  await page.unroute(rota);
  await tentar.click();
  await expect(page.getByText('09:00 às 12:00 e 13:00 às 19:00').first()).toBeVisible();
  await expect(page.getByText('Fechado')).toHaveCount(2); // domingo e segunda
});
