import {expect, test} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {cadastrarNaEtapa, consultar, emailNovo, esperarAnimacoes, irParaOsDados, SENHA} from './ajudantes';

test('cadastro novo avança para a revisão', async ({page}) => {
  await irParaOsDados(page);
  // Sem conta, quem avança é o formulário: não há "Continuar" solto.
  await expect(page.getByRole('button', {name: 'Continuar', exact: true})).toHaveCount(0);
  await cadastrarNaEtapa(page);
});

test('o cadastro não deixa nome nem celular nos metadados da conta; eles vão para a ficha', async ({
  page,
}) => {
  const email = emailNovo();
  await irParaOsDados(page);
  await cadastrarNaEtapa(page, {email, nome: '  Ana Souza ', celular: '+55 11 98765-4321'});

  const [usuario] = await consultar<{meta: Record<string, unknown>}>(
    'select raw_user_meta_data as meta from auth.users where email = $1',
    [email],
  );
  expect(usuario!.meta).toMatchObject({aceite_termos: true, aceite_promocoes: false});
  expect(usuario!.meta).not.toHaveProperty('nome');
  expect(usuario!.meta).not.toHaveProperty('celular');
  expect(
    await consultar(
      `select c.nome, c.celular, (select array_agg(s.tipo::text order by s.tipo::text) from public.consentimentos s
          where s.cliente_id = c.id) as aceites from public.clientes c where c.email = $1`,
      [email],
    ),
  ).toEqual([{nome: 'Ana Souza', celular: '11987654321', aceites: ['politica_privacidade', 'termos_uso']}]);
});

test('se a ficha não grava depois de criar a conta, não fica sessão, o digitado continua e a tela diz o que fazer', async ({
  page,
}) => {
  await irParaOsDados(page);
  await page.route('**/rest/v1/rpc/atualizar_meus_dados', (r) => r.abort());
  await page.getByRole('textbox', {name: /^Nome/}).fill('Ana Souza');
  await page.getByRole('textbox', {name: /^E-mail/}).fill(emailNovo());
  await page.getByRole('textbox', {name: /^Celular/}).fill('11 98765-4321');
  await page.getByLabel(/^Senha/).fill(SENHA);
  await page.getByRole('checkbox', {name: /Li e aceito/}).check();
  await page.getByRole('button', {name: 'Criar conta e continuar'}).click();

  await expect(
    page.getByRole('alert').filter({hasText: 'Sua conta foi criada, mas não salvamos seu nome e celular.'}),
  ).toBeVisible();
  await expect(page.getByRole('textbox', {name: /^Nome/})).toHaveValue('Ana Souza');
  await expect(page.getByText('Você entrou como')).toHaveCount(0);
  await expect(page.getByRole('button', {name: 'Continuar', exact: true})).toHaveCount(0);
});

test('e-mail já cadastrado avisa, e a aba "Já tenho conta" entra com a senha certa', async ({page}) => {
  const email = emailNovo();
  await irParaOsDados(page);
  await cadastrarNaEtapa(page, {email});

  await irParaOsDados(page); // recarrega a página: a sessão vive só na memória
  await page.getByRole('textbox', {name: /^Nome/}).fill('Ana Souza');
  await page.getByRole('textbox', {name: /^E-mail/}).fill(email);
  await page.getByRole('textbox', {name: /^Celular/}).fill('11 98765-4321');
  await page.getByLabel(/^Senha/).fill(SENHA);
  await page.getByRole('checkbox', {name: /Li e aceito/}).check();
  await page.getByRole('button', {name: 'Criar conta e continuar'}).click();
  await expect(
    page.getByRole('alert').filter({hasText: 'Este e-mail já tem conta. Entre na aba “Já tenho conta”.'}),
  ).toBeVisible();

  await page.getByRole('tab', {name: 'Já tenho conta'}).click();
  await expect(page.getByRole('alert').filter({hasText: 'já tem conta'})).toHaveCount(0); // o erro da outra aba não acompanha
  await page.getByRole('button', {name: 'Entrar e continuar'}).click();
  await expect(page.getByRole('heading', {name: 'Confira e confirme'})).toBeVisible();
});

test('senha errada mostra a mensagem única de login', async ({page}) => {
  const email = emailNovo();
  await irParaOsDados(page);
  await cadastrarNaEtapa(page, {email});
  await irParaOsDados(page);

  await page.getByRole('tab', {name: 'Já tenho conta'}).click();
  await page.getByRole('textbox', {name: /^E-mail/}).fill(email);
  await page.getByLabel(/^Senha/).fill('senha-errada-999');
  await page.getByRole('button', {name: 'Entrar e continuar'}).click();
  await expect(page.getByRole('alert').filter({hasText: 'E-mail ou senha incorretos.'})).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Seus dados'})).toBeVisible();
});

test('e-mail com espaços e maiúsculas entra igual ao e-mail normal', async ({page}) => {
  const email = emailNovo();
  await irParaOsDados(page);
  await cadastrarNaEtapa(page, {email});
  await irParaOsDados(page);

  await page.getByRole('tab', {name: 'Já tenho conta'}).click();
  await page.getByRole('textbox', {name: /^E-mail/}).fill(`  ${email.toUpperCase()} `);
  await page.getByLabel(/^Senha/).fill(SENHA);
  await page.getByRole('button', {name: 'Entrar e continuar'}).click();
  await expect(page.getByRole('heading', {name: 'Confira e confirme'})).toBeVisible();
});

test('recarregar volta ao passo 1 e pede e-mail e senha; nada fica no navegador', async ({page, context}) => {
  await irParaOsDados(page);
  await cadastrarNaEtapa(page);

  // O Vue Router guarda só posições de rolagem no sessionStorage; nenhum dado da cliente.
  const guardado = () =>
    page.evaluate(() => {
      const sessao: Record<string, string> = {...sessionStorage};
      delete sessao['vue-router:scroll'];
      return {local: {...localStorage}, sessao};
    });
  expect(await guardado()).toEqual({local: {}, sessao: {}});
  expect((await context.cookies()).filter((c) => /sb-|supabase/i.test(c.name))).toEqual([]);
  expect(page.url()).not.toContain('teste');

  await page.goto('/agendar'); // página nova: o assistente recomeça do passo 1, sem sessão
  await expect(page.getByRole('heading', {name: 'Qual serviço você quer?'})).toBeVisible();
  await irParaOsDados(page);
  await expect(page.getByText('Você entrou como')).toHaveCount(0);
  await expect(page.getByRole('tab', {name: 'Primeira vez'})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Continuar', exact: true})).toHaveCount(0);
  expect(await guardado()).toEqual({local: {}, sessao: {}});
});

test('com sessão aberta, a etapa mostra o e-mail e "Sair" limpa os dados, mantendo serviço e horário', async ({
  page,
}) => {
  const email = emailNovo();
  await irParaOsDados(page);
  await cadastrarNaEtapa(page, {email});

  await page.getByRole('button', {name: 'Voltar'}).click();
  await expect(page.getByRole('heading', {name: 'Seus dados'})).toBeVisible();
  await expect(page.getByText(`Você entrou como ${email}`)).toBeVisible();
  await expect(page.getByRole('button', {name: 'Continuar', exact: true})).toBeVisible();

  await page.getByRole('button', {name: 'Sair e usar outra conta'}).click();
  await expect(page.getByRole('tab', {name: 'Primeira vez'})).toBeVisible();
  await expect(page.getByRole('button', {name: 'Continuar', exact: true})).toHaveCount(0);
  await expect(page.getByRole('textbox', {name: /^Nome/})).toHaveValue('');
  await expect(page.getByRole('textbox', {name: /^E-mail/})).toHaveValue('');
  await expect(page.getByRole('textbox', {name: /^Celular/})).toHaveValue('');
  await expect(page.getByRole('checkbox', {name: /Li e aceito/})).not.toBeChecked();
  // Serviço e horário continuam: voltar à etapa de horários mostra a escolha marcada.
  await page.getByRole('button', {name: 'Voltar'}).click();
  await expect(
    page.getByRole('group', {name: /Horários livres em/}).locator('[aria-pressed=true]'),
  ).toHaveCount(1);
});

test('campos inválidos mostram o erro e levam o foco ao primeiro', async ({page}) => {
  await irParaOsDados(page);
  await page.getByRole('checkbox', {name: /Li e aceito/}).check(); // sem o aceite o botão fica desligado
  await page.getByRole('button', {name: 'Criar conta e continuar'}).click();
  await expect(page.getByText('Digite seu nome.', {exact: true})).toBeVisible();
  await expect(page.getByText('A senha precisa ter de 8 a 72 caracteres.', {exact: true})).toBeVisible();
  await expect(page.getByRole('textbox', {name: /^Nome/})).toBeFocused();

  await page.getByRole('tab', {name: 'Já tenho conta'}).click();
  await page.getByRole('button', {name: 'Entrar e continuar'}).click();
  await expect(page.getByText('Digite sua senha.')).toBeVisible();
  const painel = page.getByRole('tabpanel');
  await expect(painel.getByText('Ao entrar, você aceita a versão atual dos termos de uso')).toBeVisible();
  await expect(painel.getByRole('link', {name: 'termos de uso'})).toHaveAttribute('href', '/termos');
  await expect(painel.getByRole('link', {name: 'política de privacidade'})).toHaveAttribute(
    'href',
    '/privacidade',
  );
  await expect(page.getByRole('link', {name: 'Esqueci minha senha'})).toHaveAttribute(
    'href',
    /^https:\/\/wa\.me\/\d+\?text=/,
  );
});

test('o botão de criar conta só liga depois do aceite, e os termos abrem num dialog sem sair da página', async ({
  page,
}) => {
  await page.goto('/meus-agendamentos');
  await page.getByRole('tab', {name: 'Primeira vez'}).click();
  const criar = page.getByRole('button', {name: 'Criar conta e continuar'});
  const aceite = page.getByRole('checkbox', {name: /Li e aceito/});
  await expect(criar).toBeDisabled();

  // Abrir o texto não marca o aceite: quem decide é a pessoa.
  for (const [link, titulo] of [
    ['termos de uso', 'Termos de uso'],
    ['política de privacidade', 'Política de privacidade'],
  ] as const) {
    await page.getByRole('tabpanel').getByRole('link', {name: link}).first().click();
    const dialogo = page.getByRole('dialog', {name: titulo});
    await expect(dialogo).toBeVisible();
    await expect(page).toHaveURL(/\/meus-agendamentos$/);
    await esperarAnimacoes(page);
    const axe = await new AxeBuilder({page}).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);
    await page.keyboard.press('Escape');
    await expect(dialogo).toBeHidden();
  }
  await expect(aceite).not.toBeChecked();
  await expect(criar).toBeDisabled();

  await aceite.check();
  await expect(criar).toBeEnabled();
  await aceite.uncheck();
  await expect(criar).toBeDisabled();
});

test('sem conexão com o Auth, mostra a mensagem de falta de conexão', async ({page}) => {
  await irParaOsDados(page);
  await page.route('**/auth/v1/**', (r) => r.abort());
  await page.getByRole('textbox', {name: /^Nome/}).fill('Ana Souza');
  await page.getByRole('textbox', {name: /^E-mail/}).fill(emailNovo());
  await page.getByRole('textbox', {name: /^Celular/}).fill('11 98765-4321');
  await page.getByLabel(/^Senha/).fill(SENHA);
  await page.getByRole('checkbox', {name: /Li e aceito/}).check();
  await page.getByRole('button', {name: 'Criar conta e continuar'}).click();
  await expect(
    page
      .getByRole('alert')
      .filter({hasText: 'Sem conexão com o servidor. Verifique a internet e tente de novo.'}),
  ).toBeVisible();
  await expect(page.getByRole('heading', {name: 'Seus dados'})).toBeVisible();
});

test('etapa "Seus dados" é acessível nas duas abas, com erros à mostra', async ({page}) => {
  await irParaOsDados(page);
  const analisar = async () => {
    await esperarAnimacoes(page); // o erro entra com fade: no meio dele o contraste medido é falso
    const axe = await new AxeBuilder({page})
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    return axe.violations.map((v) => `${v.id}: ${v.nodes.length}`);
  };

  await page.getByRole('checkbox', {name: /Li e aceito/}).check(); // sem o aceite o botão fica desligado
  await page.getByRole('button', {name: 'Criar conta e continuar'}).click();
  await expect(page.getByText('Digite seu nome.', {exact: true})).toBeVisible();
  expect(await analisar()).toEqual([]);

  await page.getByRole('tab', {name: 'Já tenho conta'}).click();
  await page.getByRole('button', {name: 'Entrar e continuar'}).click();
  await expect(page.getByText('Digite sua senha.')).toBeVisible();
  expect(await analisar()).toEqual([]);
  await expect(page.getByRole('tab', {name: 'Já tenho conta'})).toHaveAttribute('data-state', 'active');
});
