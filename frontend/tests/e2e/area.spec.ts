import {expect, test, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {readFile} from 'node:fs/promises';
import pg from 'pg';
import {
  cadastrarNaEtapa,
  consentimentosPromocoes,
  consultar,
  criarContaApi,
  emailNovo,
  esperarAnimacoes,
  irParaOsDados,
  irPeloMenu,
  livres,
  meusAgendamentos,
  reservarApi,
  SENHA,
  tentarEntrarApi,
} from './ajudantes';

const ROTA = '**/rest/v1/meus_agendamentos*';
const sessaoVencida = {
  status: 401,
  contentType: 'application/json',
  body: JSON.stringify({code: 'PGRST303', details: null, hint: null, message: 'JWT expired'}),
};

async function entrar(page: Page, email: string) {
  await page.getByRole('tab', {name: 'Já tenho conta'}).click();
  await page.getByRole('textbox', {name: /^E-mail/}).fill(email);
  await page.getByLabel(/^Senha/).fill(SENHA);
  await page.getByRole('button', {name: 'Entrar e continuar'}).click();
}

// Sem esperar a entrada terminar, o axe lê cores ainda translúcidas e acusa contraste.
async function violacoes(page: Page) {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished),
    ),
  );
  const r = await new AxeBuilder({page})
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return r.violations.map((v) => `${v.id}: ${v.nodes.length}`);
}

/** Conta nova pela API, com um horário livre do serviço (escolhido na hora: o banco local acumula reservas). `longe` pega o último, para não gastar os primeiros dias que os testes de agendar usam. */
async function contaComAgendamento(slug = 'gel', longe = false) {
  const conta = await criarContaApi();
  const horarios = await livres(slug);
  const r = await reservarApi(conta.token, slug, longe ? horarios.at(-1)! : horarios[0]!);
  expect(r.status).toBe(200);
  return {...conta, servico: (await meusAgendamentos(conta.token))[0]!.servico_nome};
}

test('sem sessão pede e-mail e senha; entrar mostra o agendamento em "Próximos"', async ({page}) => {
  const conta = await contaComAgendamento();
  await page.goto('/meus-agendamentos');
  await expect(page.getByRole('heading', {level: 1, name: 'Meus agendamentos'})).toBeVisible();
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
  await expect(page.getByRole('tab', {name: 'Já tenho conta'})).toHaveAttribute('aria-selected', 'true');
  // entrar grava o aceite dos termos vigentes: o texto e os links têm de estar à vista antes
  const painel = page.getByRole('tabpanel');
  await expect(painel.getByText('Ao entrar, você aceita a versão atual dos termos de uso')).toBeVisible();
  await expect(painel.getByRole('link', {name: 'termos de uso'})).toHaveAttribute('href', '/termos');
  await expect(painel.getByRole('link', {name: 'política de privacidade'})).toHaveAttribute(
    'href',
    '/privacidade',
  );

  await entrar(page, conta.email);
  const proximos = page.getByRole('region', {name: 'Próximos'});
  await expect(proximos.getByRole('listitem')).toHaveCount(1);
  await expect(proximos.getByText(conta.servico)).toBeVisible();
  await expect(proximos.getByText('Situação: Confirmado')).toBeVisible();
  await expect(page.getByRole('region', {name: 'Cancelados'})).toHaveCount(0);
  await expect(page.getByText(`Você entrou como ${conta.email}`)).toBeVisible();
});

test('horário futuro cancelado vai para "Cancelados", com o status legível, e "Próximos" fica vazio', async ({
  page,
}) => {
  const conta = await contaComAgendamento();
  // A cancelação é da Rachel (ainda sem tela): o teste a faz direto no banco local.
  const db = new pg.Client({connectionString: 'postgresql://postgres:postgres@127.0.0.1:54322/postgres'});
  await db.connect();
  try {
    const r = await db.query(
      "update public.agendamentos set status = 'cancelado' where cliente_id in (select id from public.clientes where email = $1)",
      [conta.email],
    );
    expect(r.rowCount).toBe(1);
  } finally {
    await db.end();
  }

  await page.goto('/meus-agendamentos');
  await entrar(page, conta.email);
  await expect(page.getByText('Você não tem horários marcados.')).toBeVisible();
  await expect(page.getByRole('region', {name: 'Próximos'}).getByRole('listitem')).toHaveCount(0);
  const cancelados = page.getByRole('region', {name: 'Cancelados'});
  await expect(cancelados.getByRole('listitem')).toHaveCount(1);
  await expect(cancelados.getByText(conta.servico)).toBeVisible();
  await expect(cancelados.getByText('Situação: Cancelado')).toBeVisible();
  expect(await violacoes(page)).toEqual([]);
});

test('conta sem agendamento vê o texto de lista vazia com link para agendar', async ({page}) => {
  const {email} = await criarContaApi();
  await page.goto('/meus-agendamentos');
  await entrar(page, email);
  await expect(page.getByText('Você não tem horários marcados.')).toBeVisible();
  await expect(page.getByRole('link', {name: 'Agendar um horário'})).toHaveAttribute('href', '/agendar');
  await expect(page.getByRole('region', {name: 'Próximos'}).getByRole('listitem')).toHaveCount(0);
});

test('uma conta não vê o agendamento de outra, nem no mesmo computador depois de "Sair"', async ({page}) => {
  const a = await contaComAgendamento();
  const b = await criarContaApi();

  await page.goto('/meus-agendamentos');
  await entrar(page, a.email);
  await expect(page.getByText('Situação: Confirmado')).toBeVisible();

  await page.getByRole('button', {name: 'Sair'}).click();
  await expect(page.getByRole('tab', {name: 'Primeira vez'})).toBeVisible();
  await expect(page.getByText('Situação:')).toHaveCount(0);
  await expect(page.getByText(a.email)).toHaveCount(0);
  await expect(page.getByRole('textbox', {name: /^E-mail/})).toHaveValue('');
  await expect(page.getByLabel(/^Senha/)).toHaveValue('');

  await entrar(page, b.email);
  await expect(page.getByText('Você não tem horários marcados.')).toBeVisible();
  await expect(page.getByText('Situação:')).toHaveCount(0);
});

test('indo de /agendar pelo menu, sem recarregar, a sessão continua; recarregar pede a senha', async ({
  page,
}) => {
  const email = emailNovo();
  await irParaOsDados(page);
  await cadastrarNaEtapa(page, {email});

  await page.evaluate(() => ((window as unknown as {marca: boolean}).marca = true));
  const menu = page.getByRole('button', {name: 'Menu'});
  if (await menu.isVisible()) await menu.click(); // no celular a navegação fica no menu
  await page.getByRole('link', {name: 'Meus agendamentos'}).click();

  await expect(page.getByRole('heading', {level: 1, name: 'Meus agendamentos'})).toBeVisible();
  await expect(page.getByText(`Você entrou como ${email}`)).toBeVisible();
  await expect(page.getByLabel(/^Senha/)).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as {marca?: boolean}).marca)).toBe(true);

  await page.reload();
  await expect(page.getByRole('tab', {name: 'Já tenho conta'})).toBeVisible();
  await expect(page.getByText('Você entrou como')).toHaveCount(0);
});

test('"Sair" não depende da rede, e nada da conta volta ao navegar pelo menu', async ({page}) => {
  const a = await contaComAgendamento();
  await page.goto('/meus-agendamentos');
  await entrar(page, a.email);
  await expect(page.getByText('Situação: Confirmado')).toBeVisible();
  await expect(page.getByRole('textbox', {name: 'Nome'})).toHaveValue('Bia Costa');
  await page.evaluate(() => ((window as unknown as {marca: boolean}).marca = true));

  await page.route(`${process.env.NUXT_PUBLIC_SUPABASE_URL}/**`, (r) => r.abort());
  await page.getByRole('button', {name: 'Sair', exact: true}).click();
  const semDados = async () => {
    await expect(page.getByRole('tab', {name: 'Já tenho conta'})).toBeVisible();
    await expect(page.getByText('Você entrou como')).toHaveCount(0);
    await expect(page.getByText('Situação:')).toHaveCount(0);
    await expect(page.getByText(a.email)).toHaveCount(0);
  };
  await semDados();

  await irPeloMenu(page, 'Serviços');
  await expect(page.getByRole('heading', {level: 1, name: 'Serviços e valores'})).toBeVisible();
  await irPeloMenu(page, 'Meus agendamentos');
  await semDados();
  expect(await page.evaluate(() => (window as unknown as {marca?: boolean}).marca)).toBe(true);
});

test('lista que responde tarde, de uma conta que já saiu, não desloga a seguinte', async ({page}) => {
  const a = await criarContaApi();
  const b = await criarContaApi();
  let liberar!: () => void;
  const segura = new Promise<void>((ok) => (liberar = ok));
  let primeira = true;
  await page.route(ROTA, async (r) => {
    if (!primeira) return r.continue();
    primeira = false;
    await segura;
    await r.fulfill(sessaoVencida);
  });
  await page.goto('/meus-agendamentos');
  await entrar(page, a.email);
  await page.getByRole('button', {name: 'Sair', exact: true}).click();
  await entrar(page, b.email);
  await expect(page.getByText('Você não tem horários marcados.')).toBeVisible();

  const atrasada = page.waitForResponse((r) => r.status() === 401);
  liberar();
  await atrasada;
  await page.waitForTimeout(500);
  await expect(page.getByText(`Você entrou como ${b.email}`)).toBeVisible();
  await expect(page.getByText('Sua sessão expirou')).toHaveCount(0);
});

test('sessão expirada ao carregar a lista volta ao formulário com a mensagem', async ({page}) => {
  const {email} = await criarContaApi();
  await page.goto('/meus-agendamentos');
  await page.route(
    ROTA,
    (r) =>
      r.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({code: 'PGRST303', details: null, hint: null, message: 'JWT expired'}),
      }),
    {times: 1},
  );
  // aceite lento: o fim da entrada não pode reabrir uma sessão que a lista já encerrou
  await page.route('**/rpc/aceitar_termos_vigentes', async (r) => {
    await new Promise((ok) => setTimeout(ok, 800));
    await r.continue();
  });
  const aceito = page.waitForResponse('**/rpc/aceitar_termos_vigentes');
  await entrar(page, email);
  await aceito;

  await expect(page.getByRole('alert').filter({hasText: 'Sua sessão expirou. Entre de novo.'})).toBeVisible();
  await expect(page.getByRole('tab', {name: 'Já tenho conta'})).toBeVisible();
  await expect(page.locator('[data-slot=skeleton]')).toHaveCount(0);
  await expect(page.getByText('Você entrou como')).toHaveCount(0);

  await entrar(page, email);
  await expect(page.getByText(`Você entrou como ${email}`)).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('falha ao carregar a lista mostra o erro e "Tentar de novo" recarrega', async ({page}) => {
  const conta = await contaComAgendamento();
  await page.goto('/meus-agendamentos');
  await page.route(ROTA, (r) => r.abort());
  await entrar(page, conta.email);
  // O cliente do Supabase repete leituras que falham na rede (1 s, 2 s, 4 s) antes de desistir.
  await expect(
    page.getByRole('alert').filter({hasText: 'Não foi possível carregar seus agendamentos'}),
  ).toBeVisible({timeout: 15_000});

  await page.unroute(ROTA);
  await page.getByRole('button', {name: 'Tentar de novo'}).click();
  await expect(page.getByText('Situação: Confirmado')).toBeVisible();
});

test('a página é acessível sem sessão e com a lista', async ({page}) => {
  const conta = await contaComAgendamento();
  await page.goto('/meus-agendamentos');
  await expect(page.getByRole('tab', {name: 'Já tenho conta'})).toBeVisible();
  expect(await violacoes(page)).toEqual([]);

  await entrar(page, conta.email);
  await expect(page.getByText('Situação: Confirmado')).toBeVisible();
  expect(await violacoes(page)).toEqual([]);
});

test('na navegação larga o link novo cabe numa linha, marca a página atual e não gera rolagem', async ({
  page,
}) => {
  await page.setViewportSize({width: 1024, height: 800}); // o menor tamanho com a navegação aberta
  await page.goto('/meus-agendamentos');
  const links = page
    .getByRole('navigation', {name: 'Navegação principal'})
    .getByRole('listitem')
    .getByRole('link');
  await expect(links.last()).toHaveAttribute('aria-current', 'page');
  const linhas = await links.evaluateAll((els) =>
    els.map((el) => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return new Set([...r.getClientRects()].map((c) => Math.round(c.top))).size;
    }),
  );
  expect(linhas).toEqual([1, 1, 1, 1, 1]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
  ).toBe(0);
});

test.describe('Meus dados', () => {
  const secao = (page: Page) => page.getByRole('region', {name: 'Meus dados'});

  async function abrir(page: Page, email: string) {
    await page.goto('/meus-agendamentos');
    await entrar(page, email);
    await expect(secao(page).getByRole('textbox', {name: 'Nome'})).toHaveValue('Bia Costa');
  }

  test('editar nome e celular persiste ao recarregar e entrar de novo', async ({page}) => {
    const {email} = await criarContaApi();
    await abrir(page, email);
    const s = secao(page);
    await expect(s.getByRole('textbox', {name: 'E-mail'})).toHaveValue(email);
    await expect(s.getByRole('textbox', {name: 'E-mail'})).toHaveJSProperty('readOnly', true);

    await s.getByRole('textbox', {name: 'Nome'}).fill('Carla Dias');
    await s.getByRole('textbox', {name: /^Celular/}).fill('(21) 98765-4321');
    await s.getByRole('button', {name: 'Salvar dados'}).click();
    await expect(s.getByRole('status').filter({hasText: 'Dados salvos.'})).toBeVisible();

    await page.reload();
    await entrar(page, email);
    await expect(s.getByRole('textbox', {name: 'Nome'})).toHaveValue('Carla Dias');
    await expect(s.getByRole('textbox', {name: /^Celular/})).toHaveValue(/98765.?4321/);
  });

  test('nome inválido mostra a mensagem no campo, foca nele e não envia', async ({page}) => {
    const {email} = await criarContaApi();
    await abrir(page, email);
    let enviou = false;
    await page.route('**/rest/v1/rpc/atualizar_meus_dados', (r) => {
      enviou = true;
      return r.continue();
    });
    const campo = secao(page).getByRole('textbox', {name: 'Nome'});
    await campo.fill('A');
    await secao(page).getByRole('button', {name: 'Salvar dados'}).click();
    await expect(secao(page).getByText('Digite seu nome.')).toBeVisible();
    await expect(campo).toHaveAttribute('aria-invalid', 'true');
    await expect(campo).toBeFocused();
    expect(enviou).toBe(false);
  });

  test('desligar e ligar as promoções diz o estado em texto e grava duas linhas novas', async ({page}) => {
    const {email, token} = await criarContaApi();
    const antes = (await consentimentosPromocoes(token)).length;
    await abrir(page, email);
    const s = secao(page);
    await expect(s.getByText('Receber promoções por e-mail: desligado')).toBeVisible();

    await s.getByRole('button', {name: 'Ligar promoções'}).click();
    await expect(s.getByText('Receber promoções por e-mail: ligado')).toBeVisible();
    await expect(s.getByRole('status').filter({hasText: 'Promoções por e-mail ligadas.'})).toBeVisible();
    await s.getByRole('button', {name: 'Desligar promoções'}).click();
    await expect(s.getByText('Receber promoções por e-mail: desligado')).toBeVisible();

    const linhas = await consentimentosPromocoes(token);
    expect(linhas.length - antes).toBe(2);
    expect(linhas.slice(-2).map((l) => l.concedido)).toEqual([true, false]);

    await page.reload();
    await entrar(page, email);
    // as linhas são true, false: ler a mais antiga (ou a primeira) mostraria "ligado"
    await expect(s.getByText('Receber promoções por e-mail: desligado')).toBeVisible();
  });

  test('ligar, desligar e ligar de novo: ao entrar em outra página o estado carregado é o da última linha', async ({
    page,
  }) => {
    const {email, token} = await criarContaApi();
    const antes = (await consentimentosPromocoes(token)).length;
    await abrir(page, email);
    const s = secao(page);
    await s.getByRole('button', {name: 'Ligar promoções'}).click();
    await expect(s.getByText('Receber promoções por e-mail: ligado')).toBeVisible();
    await s.getByRole('button', {name: 'Desligar promoções'}).click();
    await expect(s.getByText('Receber promoções por e-mail: desligado')).toBeVisible();
    await s.getByRole('button', {name: 'Ligar promoções'}).click();
    await expect(s.getByText('Receber promoções por e-mail: ligado')).toBeVisible();

    const linhas = (await consentimentosPromocoes(token)).slice(antes);
    expect(linhas.map((l) => l.concedido)).toEqual([true, false, true]);

    const outra = await page.context().newPage();
    await outra.goto('/meus-agendamentos');
    await entrar(outra, email);
    await expect(secao(outra).getByText('Receber promoções por e-mail: ligado', {exact: true})).toBeVisible();
    await expect(secao(outra).getByRole('button', {name: 'Desligar promoções'})).toBeVisible();
  });

  test('alterar a senha: a nova entra e a antiga falha', async ({page}) => {
    const {email} = await criarContaApi();
    await abrir(page, email);
    const s = secao(page);
    await s.getByLabel('Nova senha').fill('curta');
    await s.getByRole('button', {name: 'Alterar senha'}).click();
    await expect(s.getByText('A senha precisa ter de 8 a 72 caracteres.')).toBeVisible();
    await expect(s.getByLabel('Nova senha')).toBeFocused();

    await s.getByLabel('Nova senha').fill('outra-senha-456');
    await s.getByRole('button', {name: 'Alterar senha'}).click();
    await expect(s.getByRole('status').filter({hasText: 'Senha alterada.'})).toBeVisible();
    await expect(s.getByLabel('Nova senha')).toHaveValue('');

    await page.getByRole('button', {name: 'Sair', exact: true}).click();
    await page.getByRole('tab', {name: 'Já tenho conta'}).click();
    await page.getByRole('textbox', {name: /^E-mail/}).fill(email);
    await page.getByLabel(/^Senha/).fill(SENHA);
    await page.getByRole('button', {name: 'Entrar e continuar'}).click();
    await expect(page.getByRole('alert').filter({hasText: 'E-mail ou senha incorretos.'})).toBeVisible();

    await page.getByLabel(/^Senha/).fill('outra-senha-456');
    await page.getByRole('button', {name: 'Entrar e continuar'}).click();
    await expect(page.getByText(`Você entrou como ${email}`)).toBeVisible();
  });

  test('"Baixar meus dados" entrega um .json com a conta e sem agendamentos de outra', async ({page}) => {
    const a = await contaComAgendamento();
    const b = await contaComAgendamento('manutencao');
    await page.goto('/meus-agendamentos');
    await entrar(page, a.email);
    await expect(secao(page).getByRole('textbox', {name: 'Nome'})).toHaveValue('Bia Costa');

    const [arquivo] = await Promise.all([
      page.waitForEvent('download'),
      secao(page).getByRole('button', {name: 'Baixar meus dados'}).click(),
    ]);
    expect(arquivo.suggestedFilename()).toBe('meus-dados.json');
    const texto = await readFile((await arquivo.path())!, 'utf-8');
    const dados = JSON.parse(texto);
    expect(dados.conta.email).toBe(a.email);
    expect(dados.cliente.email).toBe(a.email);
    expect(dados.agendamentos).toHaveLength(1);
    expect(dados.agendamentos[0].servico).toBe(a.servico);
    expect(texto).not.toContain(b.email);
    expect(texto).toContain('\n  '); // legível: indentado
  });

  test('sessão que expira ao salvar volta ao formulário com a mensagem', async ({page}) => {
    const {email} = await criarContaApi();
    await abrir(page, email);
    await page.route('**/rest/v1/rpc/atualizar_meus_dados', (r) => r.fulfill(sessaoVencida));
    await secao(page).getByRole('button', {name: 'Salvar dados'}).click();
    await expect(
      page.getByRole('alert').filter({hasText: 'Sua sessão expirou. Entre de novo.'}),
    ).toBeVisible();
    await expect(page.getByRole('tab', {name: 'Já tenho conta'})).toBeVisible();
    await expect(page.getByText('Você entrou como')).toHaveCount(0);
  });

  test('resposta atrasada de uma conta não desloga nem preenche a conta seguinte', async ({page}) => {
    const a = await criarContaApi();
    const b = await criarContaApi();
    await abrir(page, a.email);
    let liberar!: () => void;
    const segura = new Promise<void>((ok) => (liberar = ok));
    await page.route('**/rest/v1/rpc/atualizar_meus_dados', async (r) => {
      await segura;
      await r.fulfill(sessaoVencida);
    });
    await secao(page).getByRole('textbox', {name: 'Nome'}).fill('Dona Antiga');
    await secao(page).getByRole('button', {name: 'Salvar dados'}).click();
    await page.getByRole('button', {name: 'Sair', exact: true}).click();
    await entrar(page, b.email);
    await expect(secao(page).getByRole('textbox', {name: 'Nome'})).toHaveValue('Bia Costa');

    liberar();
    await page.waitForTimeout(500);
    await expect(page.getByText(`Você entrou como ${b.email}`)).toBeVisible();
    await expect(secao(page).getByRole('textbox', {name: 'Nome'})).toHaveValue('Bia Costa');
    await expect(page.getByText('Sua sessão expirou')).toHaveCount(0);
  });

  test('a página com "Meus dados" é acessível', async ({page}) => {
    const {email} = await criarContaApi();
    await abrir(page, email);
    await esperarAnimacoes(page);
    expect(await violacoes(page)).toEqual([]);
  });
});

test.describe('Excluir conta', () => {
  const FUNCAO = `${process.env.NUXT_PUBLIC_SUPABASE_URL}/functions/v1/excluir-conta`;
  const secao = (page: Page) => page.getByRole('region', {name: 'Excluir conta'});

  async function abrir(page: Page, email: string) {
    await page.goto('/meus-agendamentos');
    await entrar(page, email);
    await expect(secao(page).getByRole('button', {name: 'Excluir minha conta'})).toBeVisible();
  }

  type Ficha = {nome: string | null; email: string | null; celular: string | null};
  const fichaDe = (email: string) =>
    consultar<Ficha>('select nome, email, celular from public.clientes where email = $1', [email]);

  test('apaga a conta pela tela: agendamento futuro cancelado, ficha sem dados pessoais, entrar não funciona mais, outra conta intacta', async ({
    page,
  }) => {
    const a = await contaComAgendamento('gel', true);
    const b = await contaComAgendamento('manutencao', true);
    const [ids] = await consultar<{agendamento: string; cliente: string}>(
      'select a.id as agendamento, c.id as cliente from public.agendamentos a join public.clientes c on c.id = a.cliente_id where c.email = $1',
      [a.email],
    );
    await abrir(page, a.email);

    const s = secao(page);
    await s.getByRole('button', {name: 'Excluir minha conta'}).click();
    const aviso = s.getByRole('alert');
    await expect(aviso).toContainText('dados pessoais');
    await expect(aviso).toContainText('horários futuros serão cancelados');
    await expect(aviso).toContainText('Não dá para desfazer');
    await expect(aviso.getByText('Excluir minha conta?')).toBeFocused();
    await esperarAnimacoes(page);
    expect(await violacoes(page)).toEqual([]);

    await s.getByRole('button', {name: 'Sim, excluir minha conta'}).click();
    await expect(page.getByRole('status').filter({hasText: 'Conta excluída.'})).toBeVisible();
    await expect(page.getByRole('tab', {name: 'Já tenho conta'})).toBeVisible();
    await expect(page.getByText('Você entrou como')).toHaveCount(0);
    await expect(page.getByText(a.email)).toHaveCount(0);

    // Observação para a política de privacidade (sem asserção): o log de auditoria do Auth guarda o e-mail?
    const [rastros] = await consultar<{por_ator: string; em_qualquer_campo: string}>(
      `select count(*) filter (where payload->>'actor_username' = $1) as por_ator,
              count(*) filter (where payload::text like '%' || $1 || '%') as em_qualquer_campo
         from auth.audit_log_entries`,
      [a.email],
    );
    console.log(
      `audit_log_entries depois da exclusão: actor_username=${rastros!.por_ator}, em qualquer campo=${rastros!.em_qualquer_campo}`,
    );

    // pelo banco: o usuário sumiu, o horário futuro está cancelado e a ficha ficou sem nome, e-mail e celular
    expect(await consultar('select 1 from auth.users where email = $1', [a.email])).toHaveLength(0);
    const [ag] = await consultar<{status: string}>('select status from public.agendamentos where id = $1', [
      ids!.agendamento,
    ]);
    expect(ag!.status).toBe('cancelado');
    const [ficha] = await consultar<Ficha & {user_id: string | null; anonimizada: boolean}>(
      'select nome, email, celular, user_id, anonimizado_em is not null as anonimizada from public.clientes where id = $1',
      [ids!.cliente],
    );
    expect(ficha).toEqual({nome: null, email: null, celular: null, user_id: null, anonimizada: true});

    // pela tela e pela API: a mesma senha já não entra
    await entrar(page, a.email);
    await expect(page.getByRole('alert').filter({hasText: 'E-mail ou senha incorretos.'})).toBeVisible();
    expect(await tentarEntrarApi(a.email)).toEqual({status: 400, codigo: 'invalid_credentials'});

    // a outra conta não foi tocada
    expect((await fichaDe(b.email))[0]).toMatchObject({nome: 'Bia Costa', email: b.email});
    expect((await meusAgendamentos(b.token)).map((x) => x.status)).toEqual(['confirmado']);
    expect((await tentarEntrarApi(b.email)).status).toBe(200);
  });

  test('"Cancelar" fecha o aviso, devolve o foco ao botão e não mexe na conta', async ({page}) => {
    const conta = await contaComAgendamento('gel', true);
    let chamou = false;
    await page.route('**/functions/v1/excluir-conta', (r) => {
      chamou = true;
      return r.continue();
    });
    await abrir(page, conta.email);
    const s = secao(page);
    await s.getByRole('button', {name: 'Excluir minha conta'}).click();
    await s.getByRole('button', {name: 'Cancelar'}).click();

    await expect(s.getByRole('alert')).toHaveCount(0);
    await expect(s.getByRole('button', {name: 'Excluir minha conta'})).toBeFocused();
    await expect(page.getByText(`Você entrou como ${conta.email}`)).toBeVisible();
    expect(chamou).toBe(false);
    expect((await fichaDe(conta.email))[0]).toMatchObject({email: conta.email});
    expect((await meusAgendamentos(conta.token)).map((x) => x.status)).toEqual(['confirmado']);
    expect((await tentarEntrarApi(conta.email)).status).toBe(200);
  });

  test('token inválido ou ausente: a função responde 401 e nada muda', async () => {
    const conta = await contaComAgendamento('gel', true);
    const chave = process.env.NUXT_PUBLIC_SUPABASE_ANON_KEY!;
    const respostas = await Promise.all([
      fetch(FUNCAO, {method: 'POST', headers: {Authorization: 'Bearer token-falso', apikey: chave}}),
      fetch(FUNCAO, {method: 'POST', headers: {apikey: chave}}),
      // a chave anon é um JWT válido, mas não é de uma pessoa: getUser a recusa
      fetch(FUNCAO, {method: 'POST', headers: {Authorization: `Bearer ${chave}`, apikey: chave}}),
    ]);
    expect(respostas.map((r) => r.status)).toEqual([401, 401, 401]);
    expect(await respostas[0]!.json()).toEqual({ok: false});

    expect((await fetch(FUNCAO, {method: 'GET', headers: {apikey: chave}})).status).toBe(405);
    const opcoes = await fetch(FUNCAO, {method: 'OPTIONS'});
    expect(opcoes.status).toBe(204);
    expect(opcoes.headers.get('access-control-allow-origin')).toBe('*');

    expect((await fichaDe(conta.email))[0]).toMatchObject({email: conta.email});
    expect((await meusAgendamentos(conta.token)).map((x) => x.status)).toEqual(['confirmado']);
    expect((await tentarEntrarApi(conta.email)).status).toBe(200);
  });

  test('erro do servidor ou da rede mostra a mensagem, mantém a sessão e o botão volta a funcionar; clique duplo manda um pedido só', async ({
    page,
  }) => {
    const conta = await contaComAgendamento('gel', true);
    await abrir(page, conta.email);
    const s = secao(page);
    await s.getByRole('button', {name: 'Excluir minha conta'}).click();
    const confirmar = s.getByRole('button', {name: 'Sim, excluir minha conta'});

    let pedidos = 0;
    let liberar!: () => void;
    const segura = new Promise<void>((ok) => (liberar = ok));
    await page.route('**/functions/v1/excluir-conta', async (r) => {
      pedidos++;
      await segura;
      await r.fulfill({status: 500, contentType: 'application/json', body: '{"ok":false}'});
    });
    await confirmar.dblclick();
    await expect(confirmar).toHaveAttribute('aria-busy', 'true');
    liberar();
    await expect(
      s.getByText('Não foi possível excluir sua conta agora. Tente de novo em instantes.'),
    ).toBeVisible();
    expect(pedidos).toBe(1);
    await expect(confirmar).toHaveAttribute('aria-busy', 'false');
    await expect(page.getByText(`Você entrou como ${conta.email}`)).toBeVisible();

    await page.unroute('**/functions/v1/excluir-conta');
    await page.route('**/functions/v1/excluir-conta', (r) => r.abort());
    await confirmar.click();
    await expect(
      s.getByText('Sem conexão com o servidor. Verifique a internet e tente de novo.'),
    ).toBeVisible();
    await expect(page.getByText('Conta excluída.')).toHaveCount(0);
    await expect(page.getByText(`Você entrou como ${conta.email}`)).toBeVisible();
    expect((await tentarEntrarApi(conta.email)).status).toBe(200);
  });
});
