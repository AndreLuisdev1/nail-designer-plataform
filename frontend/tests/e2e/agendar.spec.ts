import {expect, test, type Page} from '@playwright/test';
import {
  cadastrarNaEtapa,
  consultar,
  criarContaApi,
  DIA_LIVRE,
  emailNovo,
  entrarApi,
  irParaOsDados,
  irPeloMenu,
  livres,
  meusAgendamentos,
  reservarApi,
  SENHA,
  segurar,
} from './ajudantes';

// Estes testes criam agendamentos de verdade no banco local. Serviços curtos gastam pouca agenda; o primeiro
// horário livre é lido na hora (os anteriores já foram ocupados), então nenhum teste depende de um dia fixo.
const confirmar = (page: Page) => page.getByRole('button', {name: 'Segure para confirmar'});

async function entrarPelaAba(page: Page, email: string) {
  await page.getByRole('tab', {name: 'Já tenho conta'}).click();
  await page.getByRole('textbox', {name: /^E-mail/}).fill(email);
  await page.getByLabel(/^Senha/).fill(SENHA);
  await page.getByRole('button', {name: 'Entrar e continuar'}).click();
  await expect(page.getByRole('heading', {name: 'Confira e confirme'})).toBeVisible();
}

test('fluxo completo cria o agendamento e mostra "Pronto"', async ({page}) => {
  const [esperado] = await livres('remocao');
  const email = emailNovo();
  await irParaOsDados(page, 'remocao');
  await cadastrarNaEtapa(page, {email});
  await segurar(confirmar(page));

  await expect(page.getByRole('heading', {name: 'Pronto, Ana.'})).toBeVisible();
  await expect(page.getByText('Remoção:')).toBeVisible();
  await expect(page.getByText(`às ${esperado!.hora}`)).toBeVisible();
  await expect(page.getByText('Rua José Bonifácio, 422')).toBeVisible();
  await expect(
    page.getByText('Guarde este horário: não enviamos e-mail de confirmação.', {exact: true}),
  ).toBeVisible();
  await expect(page.getByText('demonstração')).toHaveCount(0);
  await expect(page.getByRole('link', {name: 'Ver meus agendamentos'})).toHaveAttribute(
    'href',
    '/meus-agendamentos',
  );
  await expect(page.getByRole('link', {name: 'Voltar ao início'})).toHaveAttribute('href', '/');

  const linhas = await meusAgendamentos(await entrarApi(email));
  expect(linhas).toHaveLength(1);
  expect(linhas[0]!.servico_nome).toBe('Remoção');
  expect(new Date(linhas[0]!.inicio).getTime()).toBe(new Date(esperado!.inicio).getTime());

  // computador emprestado: sair aqui mesmo, e a área da cliente abre sem nada
  await page.getByRole('button', {name: 'Sair desta conta'}).click();
  await expect(page.getByRole('status').filter({hasText: 'Você saiu desta conta.'})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Sair desta conta'})).toHaveCount(0);
  await irPeloMenu(page, 'Meus agendamentos');
  await expect(page.getByRole('tab', {name: 'Já tenho conta'})).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('textbox', {name: /^E-mail/})).toHaveValue('');
  await expect(page.getByText('Você entrou como')).toHaveCount(0);
  await expect(page.getByText('Situação:')).toHaveCount(0);
});

test('outra cliente leva o horário antes: avisa, recarrega os horários e deixa escolher outro', async ({
  page,
}) => {
  const [alvo] = await livres('remocao');
  const outra = await criarContaApi();
  await irParaOsDados(page, 'remocao');
  await cadastrarNaEtapa(page);
  expect((await reservarApi(outra.token, 'remocao', alvo!)).status).toBe(200);

  await segurar(confirmar(page));
  await expect(
    page.getByRole('alert').filter({hasText: 'Esse horário acabou de ser ocupado. Escolha outro.'}),
  ).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Escolha o dia e o horário'})).toBeVisible();
  await expect(page.locator('[data-slot=skeleton]')).toHaveCount(0);
  await expect(
    page
      .getByRole('group', {name: /Horários livres em/})
      .getByRole('button', {name: alvo!.hora, exact: true}),
  ).toHaveCount(0);

  // A hora foi limpa: sem escolher outra não dá para seguir; escolhendo, a confirmação funciona.
  await page.getByRole('button', {name: 'Continuar'}).click();
  await expect(page.getByRole('alert').filter({hasText: 'Escolha o dia e o horário'})).toBeVisible();
  // a disputa pode ter levado o último horário do dia: aí a tela pede outro dia
  if ((await page.getByRole('group', {name: /Horários livres em/}).count()) === 0)
    await page.locator(DIA_LIVRE).first().click();
  await page
    .getByRole('group', {name: /Horários livres em/})
    .getByRole('button')
    .first()
    .click();
  await page.getByRole('button', {name: 'Continuar'}).click(); // "Seus dados": a sessão continua
  await page.getByRole('button', {name: 'Continuar'}).click();
  await segurar(confirmar(page));
  await expect(page.getByRole('heading', {name: 'Pronto, Ana.'})).toBeVisible();
});

test('segurar duas vezes para confirmar cria um só agendamento', async ({page}) => {
  const email = emailNovo();
  await irParaOsDados(page, 'esmaltacao');
  await cadastrarNaEtapa(page, {email});
  let envios = 0;
  page.on('request', (r) => r.method() === 'POST' && r.url().includes('/rpc/criar_agendamento') && envios++);
  // A resposta demora, para o segundo clique cair enquanto o primeiro ainda espera.
  await page.route('**/rpc/criar_agendamento', async (r) => {
    await new Promise((ok) => setTimeout(ok, 3500));
    await r.continue();
  });
  await segurar(confirmar(page));
  await segurar(confirmar(page));
  await expect(confirmar(page)).toHaveAttribute('aria-busy', 'true');
  // o envio se vê (opacidade e cursor) e se ouve, sem desativar o botão (que perderia o foco)
  await expect(confirmar(page)).toHaveCSS('opacity', '0.7');
  await expect(confirmar(page)).toHaveCSS('cursor', 'progress');
  await expect(page.getByRole('status').filter({hasText: 'Enviando…'})).toHaveCount(1);
  await expect(page.getByRole('heading', {name: 'Pronto, Ana.'})).toBeVisible();

  expect(envios).toBe(1);
  expect(await meusAgendamentos(await entrarApi(email))).toHaveLength(1);
});

test('confirmar pede segurar: toque curto ou solto antes não envia; segurar pelo teclado envia', async ({page}) => {
  await irParaOsDados(page, 'esmaltacao');
  await cadastrarNaEtapa(page);
  let envios = 0;
  page.on('request', (r) => r.method() === 'POST' && r.url().includes('/rpc/criar_agendamento') && envios++);
  await confirmar(page).click();
  await confirmar(page).click({delay: 500});
  await confirmar(page).press('Enter');
  await page.waitForTimeout(1300); // mais que o tempo de encher: nada ficou contando sozinho
  expect(envios).toBe(0);
  await expect(confirmar(page)).not.toHaveAttribute('aria-busy', 'true');

  await confirmar(page).press('Enter', {delay: 1300});
  await expect(page.getByRole('heading', {name: 'Pronto, Ana.'})).toBeVisible();
  expect(envios).toBe(1);
});

test('quarta reserva da mesma conta mostra o limite e o botão continua disponível', async ({page}) => {
  const conta = await criarContaApi();
  for (let i = 0; i < 3; i++) {
    const [primeiro] = await livres('remocao');
    expect((await reservarApi(conta.token, 'remocao', primeiro!)).status).toBe(200);
  }
  await irParaOsDados(page, 'remocao');
  await entrarPelaAba(page, conta.email);
  await segurar(confirmar(page));

  await expect(
    page
      .getByRole('alert')
      .filter({hasText: 'Você já tem o máximo de horários futuros. Fale com a Rachel para marcar mais.'}),
  ).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Confira e confirme'})).toBeVisible();
  await expect(confirmar(page)).toBeEnabled();
  await expect(confirmar(page)).not.toHaveAttribute('aria-busy', 'true');
  expect(await meusAgendamentos(conta.token)).toHaveLength(3);
});

test('sem conexão, mostra o erro e o botão volta a funcionar; entrando pela conta, o cumprimento não tem nome', async ({
  page,
}) => {
  const conta = await criarContaApi();
  await irParaOsDados(page, 'remocao');
  await entrarPelaAba(page, conta.email);

  await page.route('**/rpc/criar_agendamento', (r) => r.abort());
  await segurar(confirmar(page));
  await expect(
    page
      .getByRole('alert')
      .filter({hasText: 'Sem conexão com o servidor. Verifique a internet e tente de novo.'}),
  ).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Confira e confirme'})).toBeVisible();
  await expect(confirmar(page)).not.toHaveAttribute('aria-busy', 'true');

  await page.unroute('**/rpc/criar_agendamento');
  await segurar(confirmar(page));
  await expect(page.getByRole('heading', {name: 'Pronto.', exact: true})).toBeVisible();
  expect(await meusAgendamentos(conta.token)).toHaveLength(1);
});

/** O banco grava a reserva, mas a resposta não chega ao navegador. */
const perderResposta = (page: Page) =>
  page.route('**/rpc/criar_agendamento', async (r) => {
    await r.fetch();
    await r.abort();
  });

test('resposta perdida depois de gravar: mostra "Pronto" e não marca de novo', async ({page}) => {
  const conta = await criarContaApi();
  await irParaOsDados(page, 'remocao');
  await entrarPelaAba(page, conta.email);
  await perderResposta(page);
  await segurar(confirmar(page));
  await expect(page.getByRole('heading', {name: 'Pronto.', exact: true})).toBeVisible();
  expect(await meusAgendamentos(conta.token)).toHaveLength(1);
});

test('resposta perdida e outro serviço escolhido: mostra a reserva que já existe, sem criar a segunda', async ({page}) => {
  const [primeira] = await livres('remocao');
  const conta = await criarContaApi();
  await irParaOsDados(page, 'remocao');
  await entrarPelaAba(page, conta.email);
  await perderResposta(page);
  await page.route('**/rest/v1/meus_agendamentos*', (r) => r.abort());
  await segurar(confirmar(page));
  await expect(page.getByRole('alert').filter({hasText: 'Sem conexão com o servidor.'})).toBeVisible({timeout: 20_000});

  await page.unroute('**/rest/v1/meus_agendamentos*');
  // outro serviço, e não outra hora: o dia pode ter um horário só, e aí a "outra" hora seria a mesma
  for (let i = 0; i < 3; i++) await page.getByRole('button', {name: 'Voltar', exact: true}).click();
  await page.getByRole('radio', {name: /^Esmaltação em gel/}).click();
  await page.getByRole('button', {name: 'Continuar'}).click();
  await page.locator(DIA_LIVRE).first().click();
  await page.getByRole('group', {name: /Horários livres em/}).getByRole('button').first().click();
  await page.getByRole('button', {name: 'Continuar'}).click();
  await page.getByRole('button', {name: 'Continuar'}).click();
  await segurar(confirmar(page));
  await expect(page.getByText('Sua tentativa anterior já tinha sido gravada')).toBeVisible();
  await expect(page.getByText(`às ${primeira!.hora}`)).toBeVisible();
  expect(await meusAgendamentos(conta.token)).toHaveLength(1);
});

test('preço mudou com a página aberta: mostra o novo valor e só grava depois de confirmar de novo', async ({page}) => {
  const conta = await criarContaApi();
  const [antes] = await consultar<{preco_centavos: number}>(
    "select preco_centavos from public.servicos where slug = 'remocao'",
  );
  await irParaOsDados(page, 'remocao');
  await entrarPelaAba(page, conta.email);
  try {
    await consultar("update public.servicos set preco_centavos = 98700 where slug = 'remocao'");
    await segurar(confirmar(page));
    await expect(page.getByRole('alert').filter({hasText: 'O preço deste serviço mudou.'})).toBeVisible();
    await expect(page.getByText(/R\$\s987/).first()).toBeVisible();
    expect(await meusAgendamentos(conta.token)).toHaveLength(0);
    await segurar(confirmar(page));
    await expect(page.getByRole('heading', {name: 'Pronto.', exact: true})).toBeVisible();
    expect(await meusAgendamentos(conta.token)).toHaveLength(1);
  } finally {
    await consultar("update public.servicos set preco_centavos = $1 where slug = 'remocao'", [antes!.preco_centavos]);
  }
});

test('sessão que acabou na hora de confirmar volta aos dados, sem "Confirmar"', async ({page}) => {
  await irParaOsDados(page, 'remocao');
  await cadastrarNaEtapa(page);
  await page.route('**/rpc/criar_agendamento', (r) =>
    r.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({
        code: 'P0001',
        message: 'NAO_AUTENTICADA',
        details: 'Entre na sua conta.',
        hint: null,
      }),
    }),
  );
  await segurar(confirmar(page));

  await expect(page.getByRole('alert').filter({hasText: 'Sua sessão expirou. Entre de novo.'})).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Seus dados'})).toBeVisible();
  await expect(page.getByRole('tab', {name: 'Primeira vez'})).toBeVisible();
  await expect(confirmar(page)).toHaveCount(0);
  await expect(page.getByRole('button', {name: 'Continuar', exact: true})).toHaveCount(0);
});
