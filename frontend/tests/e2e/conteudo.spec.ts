import {expect, test} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {consultar, criarAdminApi, entrarNoPainel, esperarAnimacoes, irPeloMenu} from './ajudantes';

// PNG de 1 x 1 pixel: basta para exercitar o recorte (a saída é sempre 960 x 1200).
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

test('a Rachel troca o contato no painel e o site mostra os dados novos', async ({page}) => {
  const admin = await criarAdminApi();
  try {
    await entrarNoPainel(page, admin);
    await irPeloMenu(page, 'Site');
    const secao = page.getByRole('region', {name: 'Contato e endereço'});
    await expect(secao.getByLabel('WhatsApp (com DDD)')).toHaveValue('(12) 99657-9458');

    await secao.getByLabel('WhatsApp (com DDD)').fill('123');
    await secao.getByRole('button', {name: 'Salvar contato'}).click();
    await expect(secao.getByText('Digite o WhatsApp com DDD')).toBeVisible();
    await expect(secao.getByLabel('WhatsApp (com DDD)')).toBeFocused();

    await secao.getByLabel('WhatsApp (com DDD)').fill('11 98888-7777');
    await secao.getByLabel('Instagram (usuário)').fill('@rachel.teste');
    await secao.getByLabel('E-mail (opcional)').fill('oi@rachel.teste');
    await secao.getByLabel('Endereço: rua e número').fill('Rua Nova, 10');
    await secao.getByRole('button', {name: 'Salvar contato'}).click();
    await expect(secao.getByText('Contato salvo.')).toBeVisible();

    await page.goto('/contato');
    const whats = page.getByRole('link', {name: /\(11\) 98888-7777/});
    await expect(whats).toHaveAttribute('href', 'https://wa.me/5511988887777');
    await expect(page.getByRole('link', {name: /^@rachel\.teste/})).toHaveAttribute('href', 'https://instagram.com/rachel.teste');
    await expect(page.getByRole('link', {name: 'oi@rachel.teste'})).toBeVisible();
    await expect(page.getByText('Rua Nova, 10')).toBeVisible();
  } finally {
    await consultar(
      `update public.contato set whatsapp = '12996579458', instagram = 'rachelferreira.nails', email = null,
         endereco_linha1 = 'Rua José Bonifácio, 422', endereco_linha2 = 'Jardim Rafael, Caçapava – SP', observacao = 'Atendimento só com hora marcada.'`,
    );
  }
});

test('portfólio: a Rachel envia a foto com recorte, ela aparece no site; ocultar e excluir tiram de lá e do armazenamento', async ({page}) => {
  const admin = await criarAdminApi();
  const titulo = `Foto teste ${Date.now()}`;
  await entrarNoPainel(page, admin);
  await irPeloMenu(page, 'Site');
  const secao = page.getByRole('region', {name: 'Portfólio'});

  await secao.getByRole('button', {name: 'Adicionar foto'}).click();
  await secao.getByLabel('Foto (JPG, PNG ou WebP)').setInputFiles({name: 'unha.png', mimeType: 'image/png', buffer: PNG});

  const tela = secao.getByRole('img', {name: 'Prévia do recorte da foto'});
  await expect(tela).toBeVisible();
  await esperarAnimacoes(page);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
  const caixa = (await tela.boundingBox())!;
  await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  await page.mouse.down();
  await page.mouse.move(caixa.x + caixa.width / 2 + 20, caixa.y + caixa.height / 2 + 10);
  await page.mouse.up();
  await tela.focus();
  await page.keyboard.press('ArrowLeft');
  await secao.getByRole('slider').press('ArrowRight');
  await secao.getByRole('button', {name: 'Usar este recorte'}).click();

  await secao.getByRole('button', {name: 'Salvar foto'}).click();
  await expect(secao.getByText('Digite um título')).toBeVisible();
  await expect(secao.getByText('Confirme que a cliente autorizou')).toBeVisible();
  await expect(secao.getByLabel('Título')).toBeFocused();
  await secao.getByLabel('Título').fill(titulo);
  await secao.getByRole('checkbox', {name: /Tenho a autorização da cliente/}).check();
  await secao.getByLabel('Descrição (opcional)').fill('Francesinha com glitter.');
  await secao.getByRole('button', {name: 'Salvar foto'}).click();

  const item = secao.getByRole('listitem').filter({hasText: titulo});
  await expect(item).toBeVisible();
  const [linha] = await consultar<{imagem_path: string}>('select imagem_path from public.portfolio_itens where titulo = $1', [titulo]);
  expect(linha!.imagem_path).toMatch(/^[0-9a-f-]{36}\.(webp|jpg)$/);
  const urlFoto = await item.locator('img').getAttribute('src');
  expect((await page.request.get(urlFoto!)).status()).toBe(200);

  const site = await page.context().newPage();
  await site.goto('/portfolio');
  const foto = site.getByRole('img', {name: titulo});
  await expect(foto).toBeVisible();
  await expect.poll(() => foto.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(960);
  await expect(site.getByRole('figure').filter({has: foto})).toContainText('Francesinha com glitter.');
  await expect(site.getByText('Prévia do portfólio')).toHaveCount(0);

  // ocultar
  await item.getByRole('button', {name: `Editar ${titulo}`}).click();
  await secao.getByRole('checkbox', {name: /Aparece no site/}).click();
  await secao.getByRole('button', {name: 'Salvar foto'}).click();
  await expect(item.getByText('Oculta')).toBeVisible();
  await site.reload();
  await expect(site.getByRole('img', {name: titulo})).toHaveCount(0);

  // excluir: o arquivo sai do armazenamento público
  await item.getByRole('button', {name: `Excluir ${titulo}`}).click();
  await item.getByRole('button', {name: 'Sim, excluir'}).click();
  await expect(secao.getByRole('listitem').filter({hasText: titulo})).toHaveCount(0);
  expect((await page.request.get(urlFoto!)).status()).not.toBe(200);
  expect(await consultar('select 1 from public.portfolio_itens where titulo = $1', [titulo])).toHaveLength(0);
});

test('portfólio: fotos do mesmo trabalho viram um monte que abre em leque, pelo teclado e pelas setas', async ({page}) => {
  const trabalho = crypto.randomUUID();
  const titulo = `Leque teste ${Date.now()}`;
  const fotos = [1, 2, 3].map(() => `${crypto.randomUUID()}.webp`);
  await consultar(
    `insert into public.portfolio_itens (titulo, imagem_path, ordem, trabalho)
     select $1, f, n, $2::uuid from unnest($3::text[]) with ordinality as t(f, n)`,
    [titulo, trabalho, fotos],
  );
  try {
    await page.goto('/portfolio');
    const monte = page.getByRole('button', {name: `${titulo}: ver as 3 fotos`});
    await expect(monte).toBeVisible();
    await monte.click();
    const leque = page.getByRole('dialog', {name: titulo});
    await expect(leque.getByText('1 / 3')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(leque.getByText('2 / 3')).toBeVisible();
    await leque.getByRole('button', {name: 'Próxima foto'}).click();
    await expect(leque.getByText('3 / 3')).toBeVisible();
    await expect(leque.getByRole('button', {name: 'Próxima foto'})).toBeDisabled();
    await expect(leque.getByRole('button', {name: 'Foto anterior'})).toBeFocused();
    await esperarAnimacoes(page);
    expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(leque).toHaveCount(0);
    await expect(monte).toBeFocused();
  } finally {
    await consultar('delete from public.portfolio_itens where trabalho = $1', [trabalho]);
  }
});

test('cliente sem ser administradora não envia arquivo nem cria item (política do banco e do armazenamento)', async ({request}) => {
  const base = process.env.NUXT_PUBLIC_SUPABASE_URL!;
  const chave = process.env.NUXT_PUBLIC_SUPABASE_ANON_KEY!;
  const envio = await request.post(`${base}/storage/v1/object/portfolio/${crypto.randomUUID()}.webp`, {
    headers: {apikey: chave, Authorization: `Bearer ${chave}`, 'Content-Type': 'image/webp'},
    data: Buffer.from('RIFF'),
  });
  expect(envio.status()).toBeGreaterThanOrEqual(400);
  const item = await request.post(`${base}/rest/v1/portfolio_itens`, {
    headers: {apikey: chave, Authorization: `Bearer ${chave}`},
    data: {titulo: 'x', imagem_path: `${crypto.randomUUID()}.webp`},
  });
  expect(item.status()).toBeGreaterThanOrEqual(400);
});
