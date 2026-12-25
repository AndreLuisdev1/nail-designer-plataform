import {expect, test, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {
  consultar,
  criarAdminApi,
  criarContaApi,
  digitarCodigo as digitar,
  escolherHora,
  entrarNoPainel,
  esperarAnimacoes,
  livres,
  redefinirSenhaApi,
  renovarApi,
  reservarApi,
  sessaoApi,
  tentarEntrarApi,
  senhaNoPainel as senha,
  irPeloMenu,
  segurar,
} from './ajudantes';
import {formatarDataLonga} from '../../app/features/agendamento/lib/agenda';
import {codigoTotp} from './totp';
import {hojeSP, semanaDe, somarDias} from '../../app/features/painel/lib/semana';

const DIA = 24 * 60 * 60 * 1000;

const naCasca = (page: Page) => expect(page.getByRole('navigation', {name: 'Painel'})).toBeVisible();
const guardado = (page: Page) => page.evaluate(() => Object.keys(localStorage).sort());
/** A visita só é gravada quando a agenda termina de carregar. */
const visitaGravada = (page: Page) => expect.poll(() => guardado(page)).toContain('painel-ultima-visita');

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
  await visitaGravada(page);

  await page.reload();
  await naCasca(page);
  await expect(page.getByRole('heading', {name: 'Entrar no painel'})).toHaveCount(0);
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
  await visitaGravada(page);
  await page.evaluate((t) => localStorage.setItem('painel-entrou-em', String(t)), Date.now() - 8 * DIA);
  await page.reload();
  await expect(page.getByRole('heading', {name: 'Entrar no painel'})).toBeVisible();
  expect(await guardado(page)).toEqual(['painel-ultima-visita']); // é só um instante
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
  await visitaGravada(page);
  await page.getByRole('button', {name: 'Sair'}).click();
  await expect(page.getByRole('heading', {name: 'Entrar no painel'})).toBeVisible();
  expect(await guardado(page)).toEqual(['painel-ultima-visita']); // a data da visita é a única sobra
  await page.reload();
  await expect(page.getByRole('heading', {name: 'Entrar no painel'})).toBeVisible();
});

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
  await expect(item).toContainText('11987654321');
  await expect(item.getByRole('link', {name: '11987654321'})).toHaveAttribute('href', 'https://wa.me/5511987654321');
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
  await segurar(item.getByRole('button', {name: 'Segure para cancelar'}));
  await expect(item).toContainText('Situação: Cancelado');
  const h = await consultar(
    `select h.motivo from public.historico_status h join public.agendamentos a on a.id = h.agendamento_id
     join public.clientes c on c.id = a.cliente_id where c.nome = $1 and h.status_novo = 'cancelado'`,
    [nome],
  );
  expect(h).toEqual([{motivo: 'Cliente desistiu'}]);
});

const visitaHaUmMinuto = async (page: Page) => {
  await visitaGravada(page); // a carga da agenda já gravou: agora dá para recuar
  await page.evaluate(() => localStorage.setItem('painel-ultima-visita', new Date(Date.now() - 60_000).toISOString()));
};

test('reserva nova desde a última visita ganha "Nova" e perde depois de sair da agenda e voltar', async ({page}) => {
  await entrarNoPainel(page, await criarAdminApi());
  await visitaHaUmMinuto(page);
  const {nome} = await reservaDoSite();
  await page.reload(); // recarregar não pode apagar o que ela ainda não viu
  const item = await ate(page, nome, 'seguinte');
  await expect(item.getByText('Nova', {exact: true})).toBeVisible();
  await page.getByRole('button', {name: 'Dia', exact: true}).click();
  await page.getByRole('button', {name: 'Semana', exact: true}).click();
  await expect(page.getByRole('listitem').filter({hasText: nome}).getByText('Nova', {exact: true})).toBeVisible();

  await irPeloMenu(page, 'Marcar');
  await irPeloMenu(page, 'Agenda');
  const depois = await ate(page, nome, 'seguinte');
  await expect(depois.getByText('Nova', {exact: true})).toHaveCount(0);
});

test('mudar de semana mostra o esqueleto, sem as reservas da semana anterior; o WhatsApp tem alvo grande', async ({page}) => {
  const {nome} = await reservaDoSite();
  await entrarNoPainel(page, await criarAdminApi());
  const item = await ate(page, nome, 'seguinte');
  const zap = (await item.getByRole('link', {name: '11987654321'}).boundingBox())!;
  expect(zap.height).toBeGreaterThanOrEqual(44);
  let soltar!: () => void;
  const preso = new Promise<void>((r) => (soltar = r));
  await page.route('**/rest/v1/agenda_admin*', async (r) => {
    await preso;
    await r.continue();
  });
  const pedido = page.waitForRequest((r) => r.url().includes('/rest/v1/agenda_admin'));
  await page.getByRole('button', {name: 'Semana seguinte'}).click();
  expect(new URL((await pedido).url()).searchParams.get('select')).not.toMatch(/\*|email/);
  await expect(page.getByText(nome)).toHaveCount(0);
  soltar();
});

test('agenda que não carregou não diz "Sem reservas" e deixa tentar de novo', async ({page}) => {
  const rota = '**/rest/v1/agenda_admin*';
  await page.route(rota, (r) =>
    r.request().method() === 'OPTIONS'
      ? r.continue()
      : r.fulfill({status: 400, json: {code: 'XX000', message: 'falha'}, headers: {'access-control-allow-origin': '*'}}),
  );
  await entrarNoPainel(page, await criarAdminApi());
  const tentar = page.getByRole('button', {name: 'Tentar de novo'});
  await expect(tentar).toBeVisible();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByText('Sem reservas neste dia.')).toHaveCount(0);

  await page.unroute(rota);
  await tentar.click();
  await expect(page.locator('main h2')).toHaveCount(7);
  await expect(tentar).toHaveCount(0);
  await expect(page.getByRole('alert')).toHaveCount(0);
});

test('falha ao mudar a situação mostra o aviso com foco, mesmo depois de recarregar a agenda', async ({page}) => {
  const {nome} = await reservaDoSite();
  await entrarNoPainel(page, await criarAdminApi());
  const item = await ate(page, nome, 'seguinte');
  await page.route('**/rest/v1/rpc/admin_alterar_status', (r) =>
    r.request().method() === 'OPTIONS'
      ? r.continue()
      : r.fulfill({status: 400, json: {code: 'P0001', message: 'TRANSICAO_INVALIDA'}, headers: {'access-control-allow-origin': '*'}}),
  );
  await item.getByRole('button', {name: 'Cancelar reserva'}).click();
  const recarga = page.waitForResponse((r) => r.url().includes('/rest/v1/agenda_admin'));
  await segurar(item.getByRole('button', {name: 'Segure para cancelar'}));
  await recarga;
  await expect(item.getByRole('button', {name: 'Segure para cancelar'})).toBeEnabled();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.locator('#agenda-erro')).toBeFocused();
});

test('"concluído" e "faltou" não aparecem para reserva que ainda não começou; cancelar sim', async ({page}) => {
  const {nome} = await reservaDoSite();
  await entrarNoPainel(page, await criarAdminApi());
  const item = await ate(page, nome, 'seguinte');
  await expect(item.getByRole('button', {name: 'Cancelar reserva'})).toBeVisible();
  await expect(item.getByRole('button', {name: /Marcar (concluído|faltou)/})).toHaveCount(0);
});

async function abrirMarcar(page: Page) {
  await entrarNoPainel(page, await criarAdminApi());
  await irPeloMenu(page, 'Marcar');
  await expect(page.getByRole('heading', {name: 'Marcar horário'})).toBeVisible();
  const [{id}] = await consultar<{id: string}>("select id from public.servicos where slug = 'gel'");
  await page.getByLabel('Serviço').selectOption(id);
  return {servicoId: id, h: (await livres('gel'))[0]!};
}

async function escolherDia(page: Page, data: string) {
  // Os dias do mês seguinte que completam a última semana existem no DOM, mas invisíveis: não servem.
  const dia = page.locator(`[role=application] [role=button][data-value="${data}"]:not([data-outside-view])`);
  if (!(await dia.count())) await page.getByRole('button', {name: /next|próxim/i}).click();
  await dia.click();
}

const reservaDe = (nome: string) =>
  consultar<{origem: string; preco_centavos: number; corigem: string; celular: string; hora: string}>(
    `select a.origem, a.preco_centavos, c.origem as corigem, c.celular,
            to_char(a.inicio at time zone 'America/Sao_Paulo', 'HH24:MI') as hora
     from public.agendamentos a join public.clientes c on c.id = a.cliente_id where c.nome = $1`,
    [nome],
  );

test('marcar para cliente nova cria a ficha manual e a reserva, e volta para a agenda no dia', async ({page}) => {
  const {h} = await abrirMarcar(page);
  const nome = nomeUnico();
  await escolherDia(page, h.data);
  await page.getByRole('group', {name: /Horários livres em/}).getByRole('button', {name: h.hora}).click();
  await expect(page.getByLabel('Hora', {exact: true})).toContainText(h.hora);
  await page.getByRole('button', {name: 'Cliente nova'}).click();
  await page.getByLabel('Nome').fill(nome);
  await page.getByLabel('Celular').fill('(11) 98765-4321');
  await esperarAnimacoes(page);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
  await page.getByRole('button', {name: 'Marcar horário'}).click();
  await expect(page.getByRole('heading', {name: 'Agenda'})).toBeVisible();
  expect(new URL(page.url()).searchParams.get('dia')).toBe(h.data);
  await expect(page.getByRole('listitem').filter({hasText: nome})).toBeVisible();
  expect(await reservaDe(nome)).toEqual([
    {origem: 'manual', preco_centavos: expect.any(Number), corigem: 'manual', celular: '11987654321', hora: h.hora},
  ]);
});

test('marcar para cliente existente achada pela busca (sem acento e pelo celular), hora fora das faixas', async ({page}) => {
  const nome = `Zé ${nomeUnico()}`;
  await criarContaApi(nome);
  const {h} = await abrirMarcar(page);
  await escolherDia(page, h.data);
  await escolherHora(page, 'Hora', '01:00');
  await page.getByLabel('Buscar por nome ou celular').fill(nome.replace('Zé', 'ze'));
  await page.getByRole('button', {name: new RegExp(nome)}).click();
  await expect(page.getByText(`Cliente escolhida: ${nome}`)).toBeVisible();
  await page.getByRole('button', {name: 'Marcar horário'}).click();
  await expect(page.getByRole('heading', {name: 'Agenda'})).toBeVisible();
  const [r] = await reservaDe(nome);
  expect(r).toMatchObject({origem: 'manual', corigem: 'cadastro', hora: '01:00'});
  await expect(page.getByRole('listitem').filter({hasText: nome})).toBeVisible();
});

test('preço alterado em reais é o que fica gravado; preço vazio mostra erro no campo', async ({page}) => {
  const {h} = await abrirMarcar(page);
  const nome = nomeUnico();
  await escolherDia(page, h.data);
  await escolherHora(page, 'Hora', '04:00');
  await page.getByRole('button', {name: 'Cliente nova'}).click();
  await page.getByLabel('Nome').fill(nome);
  await page.getByLabel('Celular').fill('11987654321');
  await page.getByLabel('Preço (R$)').fill('');
  await page.getByRole('button', {name: 'Marcar horário'}).click();
  await expect(page.getByText('Informe o valor do serviço.')).toBeVisible();
  await expect(page.getByLabel('Preço (R$)')).toBeFocused();
  await page.getByLabel('Preço (R$)').fill('150,50');
  await page.getByRole('button', {name: 'Marcar horário'}).click();
  await expect(page.getByRole('heading', {name: 'Agenda'})).toBeVisible();
  expect((await reservaDe(nome))[0]).toMatchObject({preco_centavos: 15050});
});

test('marcar só sem o dia leva o foco ao dia; a hora se escolhe num seletor', async ({page}) => {
  await abrirMarcar(page);
  await expect(page.getByLabel('Hora', {exact: true})).toContainText('Escolher');
  await escolherHora(page, 'Hora', '04:00');
  await expect(page.getByLabel('Hora', {exact: true})).toContainText('04:00');
  await page.getByRole('button', {name: 'Cliente nova'}).click();
  await expect(page.getByLabel('Nome')).toHaveAttribute('maxlength', '80');
  await expect(page.getByLabel('E-mail (opcional)')).toHaveAttribute('maxlength', '254');
  await page.getByLabel('Nome').fill(nomeUnico());
  await page.getByLabel('Celular').fill('+55 (11) 98765-4321');
  await page.getByRole('button', {name: 'Marcar horário'}).click();
  await expect(page.getByText('Escolha o dia.')).toBeVisible();
  await expect(page.getByText('Digite o celular com DDD')).toHaveCount(0);
  await expect(page.getByRole('group', {name: 'Dia', exact: true})).toBeFocused();
});

test('marcar relê os serviços ao abrir; se falhar, avisa e deixa tentar de novo', async ({page}) => {
  await entrarNoPainel(page, await criarAdminApi());
  let falhar = true;
  await page.route('**/rest/v1/servicos?*', (r) => (falhar ? r.abort() : r.continue()));
  await irPeloMenu(page, 'Marcar');
  await expect(page.getByRole('alert')).toContainText('Não foi possível carregar os serviços.', {timeout: 30_000});
  falhar = false;
  await page.getByRole('button', {name: 'Tentar de novo'}).click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  const [{id}] = await consultar<{id: string}>("select id from public.servicos where slug = 'gel'");
  await page.getByLabel('Serviço').selectOption(id);
  await irPeloMenu(page, 'Agenda');
  const releitura = page.waitForRequest((r) => r.url().includes('/rest/v1/servicos?'));
  await irPeloMenu(page, 'Marcar');
  await releitura;
});

test('trocar de cliente cadastrada para nova limpa o outro lado; horário ocupado mostra o aviso', async ({page}) => {
  const {h} = await abrirMarcar(page);
  const {token} = await criarContaApi(nomeUnico());
  expect((await reservarApi(token, 'gel', h)).status).toBe(200);
  await escolherDia(page, h.data);
  await escolherHora(page, 'Hora', h.hora);
  await page.getByRole('button', {name: 'Cliente nova'}).click();
  await page.getByLabel('Nome').fill(nomeUnico());
  await page.getByLabel('Celular').fill('11987654321');
  await page.getByRole('button', {name: 'Cliente já cadastrada'}).click();
  await page.getByRole('button', {name: 'Cliente nova'}).click();
  await expect(page.getByLabel('Nome')).toHaveValue('');
  await page.getByLabel('Nome').fill(nomeUnico());
  await page.getByLabel('Celular').fill('11987654321');
  await page.getByRole('button', {name: 'Marcar horário'}).click();
  await expect(page.getByRole('alert')).toContainText('Esse horário acabou de ser reservado');
  await expect(page.locator('#marcar-erro')).toBeFocused();
});

const sufixo = () => Math.random().toString(36).slice(2, 8).replace(/\d/g, 'q');

/** Serviço e categoria próprios: os testes de serviços não mexem nas linhas de seed que os outros usam. */
async function criarServico(page: Page, opcoes: {preco?: string; mostrarDuracao?: boolean} = {}) {
  const nome = `Serv ${sufixo()}`;
  const categoria = `Cat ${sufixo()}`;
  await entrarNoPainel(page, await criarAdminApi());
  await irPeloMenu(page, 'Serviços');
  await expect(page.getByRole('heading', {name: 'Serviços', level: 1})).toBeVisible();
  await page.getByRole('button', {name: 'Novo serviço'}).click();
  await page.getByLabel('Nome', {exact: true}).fill(nome);
  await page.getByLabel('Nome curto').fill('Curto');
  await page.getByLabel('Descrição').fill('Descrição de teste.');
  await page.getByLabel('Preço (R$)').fill(opcoes.preco ?? '120,50');
  await page.getByLabel('Duração (minutos').fill('90');
  if (opcoes.mostrarDuracao === false) await page.getByRole('checkbox', {name: /Mostrar a duração/}).click();
  await page.getByLabel('Categoria', {exact: true}).selectOption({label: 'Nova categoria…'});
  await page.getByLabel('Nome da nova categoria').fill(categoria);
  await page.getByRole('button', {name: 'Salvar serviço'}).click();
  await expect(page.getByRole('listitem').filter({hasText: nome})).toBeVisible();
  const [{slug}] = await consultar<{slug: string}>('select slug from public.servicos where nome = $1', [nome]);
  return {nome, categoria, slug};
}

const itemNoSite = async (page: Page, nome: string) => {
  await page.goto('/servicos');
  return page.getByRole('listitem').filter({hasText: nome});
};

test('serviço novo com categoria nova aparece em /servicos do site, com o endereço nascido do nome', async ({page, context}) => {
  const {nome, categoria, slug} = await criarServico(page);
  expect(slug).toMatch(/^serv-[a-z]+$/);
  const site = await context.newPage();
  const item = await itemNoSite(site, nome);
  await expect(item).toContainText('120,50');
  await expect(item).toContainText('1 h 30');
  await expect(site.getByRole('heading', {name: categoria})).toBeVisible();
  await page.getByRole('button', {name: `Editar ${nome}`}).click();
  await esperarAnimacoes(page);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
});

test('editar o preço muda o site e não muda uma reserva já feita; o endereço não muda', async ({page, context}) => {
  const {nome, slug} = await criarServico(page);
  const h = (await livres(slug))[0]!;
  const {token} = await criarContaApi(nomeUnico());
  expect((await reservarApi(token, slug, h)).status).toBe(200);
  await page.getByRole('button', {name: `Editar ${nome}`}).click();
  await page.getByLabel('Nome', {exact: true}).fill(`${nome} novo`);
  await page.getByLabel('Preço (R$)').fill('19900');
  await page.getByRole('button', {name: 'Salvar serviço'}).click();
  await expect(page.getByRole('listitem').filter({hasText: `${nome} novo`})).toContainText('R$ 199');
  const site = await context.newPage();
  await expect(await itemNoSite(site, `${nome} novo`)).toContainText('R$ 199');
  const [r] = await consultar<{p: number; s: string}>(
    `select a.preco_centavos as p, s.slug as s from public.agendamentos a join public.servicos s on s.id = a.servico_id where s.nome = $1`,
    [`${nome} novo`],
  );
  expect(r).toEqual({p: 12050, s: slug});
});

test('desmarcar "mostrar duração" esconde a duração no site; desativar tira o serviço do site', async ({page, context}) => {
  const {nome} = await criarServico(page);
  const site = await context.newPage();
  await expect(await itemNoSite(site, nome)).toContainText('1 h 30');
  await page.getByRole('button', {name: `Editar ${nome}`}).click();
  await page.getByRole('checkbox', {name: /Mostrar a duração/}).click();
  await expect(page.getByText('Mostrar a duração para a cliente: não')).toBeVisible();
  await page.getByRole('button', {name: 'Salvar serviço'}).click();
  await expect(page.getByRole('button', {name: 'Novo serviço'})).toBeVisible();
  const item = await itemNoSite(site, nome);
  await expect(item).toBeVisible();
  await expect(item).not.toContainText('1 h 30');
  await page.getByRole('button', {name: `Editar ${nome}`}).click();
  await page.getByRole('checkbox', {name: /Ativo/}).click();
  await page.getByRole('button', {name: 'Salvar serviço'}).click();
  await expect(page.getByRole('listitem').filter({hasText: nome})).toContainText('Inativo');
  await expect(await itemNoSite(site, nome)).toHaveCount(0);
});

test('campo inválido mostra erro e foca o campo; nome repetido mostra o aviso do endereço', async ({page}) => {
  const {nome} = await criarServico(page);
  await page.getByRole('button', {name: 'Novo serviço'}).click();
  await expect(page.getByRole('heading', {name: 'Novo serviço'})).toBeFocused();
  await page.getByRole('button', {name: 'Salvar serviço'}).click();
  await expect(page.getByText('Digite o nome, de 2 a 80 letras.')).toBeVisible();
  await expect(page.getByLabel('Nome', {exact: true})).toBeFocused();
  await page.getByLabel('Nome', {exact: true}).fill(nome);
  await page.getByLabel('Nome curto').fill('Outro');
  await page.getByLabel('Preço (R$)').fill('10');
  await page.getByLabel('Categoria', {exact: true}).selectOption({index: 1});
  await page.getByRole('button', {name: 'Salvar serviço'}).click();
  await expect(page.getByRole('alert')).toContainText('Já existe um serviço com esse endereço curto.');
  await expect(page.locator('#servicos-erro')).toBeFocused();
});

test('falha por endereço repetido com categoria nova: ao corrigir o nome, salva sem criar a categoria de novo', async ({page}) => {
  const {nome} = await criarServico(page);
  const categoria = `Cat ${sufixo()}`;
  await page.getByRole('button', {name: 'Novo serviço'}).click();
  await page.getByLabel('Nome', {exact: true}).fill(nome);
  await page.getByLabel('Nome curto').fill('Outro');
  await page.getByLabel('Preço (R$)').fill('10');
  await page.getByLabel('Categoria', {exact: true}).selectOption({label: 'Nova categoria…'});
  await page.getByLabel('Nome da nova categoria').fill(categoria);
  await page.getByRole('button', {name: 'Salvar serviço'}).click();
  await expect(page.getByRole('alert')).toContainText('Já existe um serviço com esse endereço curto.');
  await page.getByLabel('Nome', {exact: true}).fill(`${nome} dois`);
  await page.getByRole('button', {name: 'Salvar serviço'}).click();
  await expect(page.getByRole('listitem').filter({hasText: `${nome} dois`})).toBeVisible();
  expect(await consultar('select 1 from public.categorias_servico where nome = $1', [categoria])).toHaveLength(1);
});

// Horários: o seed enche os próximos 35 dias; dentro deles só se mexe em segunda (sem faixa no seed).
const segundaDaqui = (semanas: number) => somarDias(semanaDe(hojeSP()).inicio, 7 * semanas + 1);

// `de` e `ate` são deslocamentos a partir da segunda; (0, 0) é só ela.
const limparSemana = (segunda: string, de = -1, ate = 5) =>
  consultar('delete from public.faixas_atendimento where data between $1::date + $2::int and $1::date + $3::int', [segunda, de, ate]);

const faixaNoBanco = (data: string, ini: string, fim: string) =>
  consultar('insert into public.faixas_atendimento (data, hora_inicio, hora_fim) values ($1, $2, $3)', [data, ini, fim]);

const faixasDa = async (segunda: string) =>
  (
    await consultar<{f: string}>(
      `select to_char(data, 'YYYY-MM-DD') || ' ' || to_char(hora_inicio, 'HH24:MI') || '-' || to_char(hora_fim, 'HH24:MI') as f
       from public.faixas_atendimento where data between $1::date - 1 and $1::date + 5 order by data, hora_inicio`,
      [segunda],
    )
  ).map((l) => l.f);

const doDia = (page: Page, data: string) => page.getByRole('region', {name: formatarDataLonga(data)});

async function abrirHorarios(page: Page, semanas: number) {
  await entrarNoPainel(page, await criarAdminApi());
  await irPeloMenu(page, 'Horários');
  await expect(page.getByRole('heading', {name: 'Horários da semana'})).toBeVisible();
  for (let i = 0; i < semanas; i++) await page.getByRole('button', {name: 'Semana seguinte', exact: true}).click();
}

async function adicionar(page: Page, data: string, ini: string, fim: string) {
  await doDia(page, data).getByRole('button', {name: /Adicionar faixa/}).click();
  await escolherHora(page, 'Início', ini);
  await escolherHora(page, 'Fim', fim);
  await page.getByRole('button', {name: 'Salvar faixa'}).click();
}

test('faixa nova vira horário no site; sobreposição é recusada; semana passada é só leitura', async ({page}) => {
  const dia = segundaDaqui(3); // dentro dos 30 dias, num dia sem faixa no seed
  await limparSemana(dia, 0, 0);
  try {
    await abrirHorarios(page, 3);
    await page.getByRole('button', {name: 'Adicionar faixa em ' + formatarDataLonga(dia)}).click();
    await escolherHora(page, 'Início', '12:00');
    await escolherHora(page, 'Fim', '09:00');
    await page.getByRole('button', {name: 'Salvar faixa'}).click();
    await expect(page.getByText('A hora de fim precisa ser depois da de início.')).toBeVisible();
    await escolherHora(page, 'Início', '09:00');
    await escolherHora(page, 'Fim', '12:00');
    await esperarAnimacoes(page);
    expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
    await page.getByRole('button', {name: 'Salvar faixa'}).click();
    await expect(doDia(page, dia)).toContainText('09:00–12:00');
    expect((await livres('gel')).filter((h) => h.data === dia).map((h) => h.hora)).toContain('09:00');

    const recarga = page.waitForRequest((r) => r.method() === 'GET' && r.url().includes('/rest/v1/faixas_atendimento'));
    await adicionar(page, dia, '11:00', '13:00');
    await recarga; // depois do erro a semana é relida, sem perder o aviso
    await expect(page.getByRole('alert')).toContainText('Essa faixa se sobrepõe a outra do mesmo dia.');
    expect((await faixasDa(dia)).filter((f) => f.startsWith(dia))).toEqual([`${dia} 09:00-12:00`]);

    await page.goto(`/agendar?servico=gel&data=${dia}`);
    await expect(page.getByRole('group', {name: /Horários livres em/}).getByRole('button', {name: '09:00'})).toBeVisible();

    await page.goto('/painel/horarios');
    await page.getByRole('button', {name: 'Semana anterior', exact: true}).click();
    await expect(page.getByText('Semana que já passou: só para consulta.')).toBeVisible();
    await expect(page.getByRole('button', {name: /Adicionar faixa|Copiar a semana/})).toHaveCount(0);
  } finally {
    await limparSemana(dia, 0, 0);
  }
});

test('copiar a semana anterior numa semana vazia cria as faixas e avisa do que o site ainda não mostra', async ({page}) => {
  const origem = segundaDaqui(7);
  const destino = segundaDaqui(8);
  await limparSemana(origem);
  await limparSemana(destino);
  try {
    await faixaNoBanco(origem, '09:00', '12:00');
    await faixaNoBanco(somarDias(origem, 2), '13:00', '18:00');
    await abrirHorarios(page, 8);
    await expect(doDia(page, destino)).toContainText('Sem horários neste dia.');
    await page.getByRole('button', {name: 'Copiar a semana anterior'}).click();
    await expect(doDia(page, destino)).toContainText('09:00–12:00');
    await expect(doDia(page, destino)).toContainText('o site ainda não mostra');
    expect(await faixasDa(destino)).toEqual([`${destino} 09:00-12:00`, `${somarDias(destino, 2)} 13:00-18:00`]);
  } finally {
    await limparSemana(origem);
    await limparSemana(destino);
  }
});

test('mexer em faixa com reserva pede confirmação citando a cliente e não mexe na reserva', async ({page}) => {
  const origem = segundaDaqui(10);
  const destino = segundaDaqui(11);
  const nome = nomeUnico();
  await limparSemana(origem);
  await limparSemana(destino);
  await criarContaApi(nome);
  const [{id}] = await consultar<{id: string}>(
    `insert into public.agendamentos (cliente_id, servico_id, inicio, duracao_min, intervalo_min, origem, preco_centavos, prazo_cancelamento_horas)
     select c.id, (select id from public.servicos where slug = 'gel'), ($2::date + time '15:00') at time zone 'America/Sao_Paulo', 60, 0, 'manual', 10000, 24
     from public.clientes c where c.nome = $1 returning id`,
    [nome, destino],
  );
  try {
    await faixaNoBanco(origem, '09:00', '12:00');
    await faixaNoBanco(destino, '14:00', '18:00');
    await abrirHorarios(page, 11);
    const confirmacao = page.getByRole('group', {name: 'Confirmação'});

    await doDia(page, destino).getByRole('button', {name: /Remover faixa/}).click();
    await expect(confirmacao).toContainText(nome);
    await expect(confirmacao).toBeFocused();
    await confirmacao.getByRole('button', {name: 'Voltar'}).click();

    await doDia(page, destino).getByRole('button', {name: /Editar faixa/}).click();
    await escolherHora(page, 'Fim', '15:30');
    await page.getByRole('button', {name: 'Salvar faixa'}).click();
    await expect(confirmacao).toContainText(nome);
    await confirmacao.getByRole('button', {name: 'Voltar'}).click();
    expect(await faixasDa(destino)).toEqual([`${destino} 14:00-18:00`]);
    await page.getByRole('button', {name: 'Cancelar', exact: true}).click();

    await page.getByRole('button', {name: 'Copiar a semana anterior'}).click();
    await expect(confirmacao).toContainText(nome);
    await esperarAnimacoes(page);
    expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
    await segurar(confirmacao.getByRole('button', {name: 'Segure para confirmar'}));
    await expect(doDia(page, destino)).toContainText('09:00–12:00');
    expect(await faixasDa(destino)).toEqual([`${destino} 09:00-12:00`]);
    expect(await consultar('select status from public.agendamentos where id = $1', [id])).toEqual([{status: 'confirmado'}]);

    await doDia(page, destino).getByRole('button', {name: /Remover faixa/}).click(); // sem reserva dentro: remove direto
    await expect(doDia(page, destino)).toContainText('Sem horários neste dia.');
  } finally {
    await consultar('delete from public.agendamentos where id = $1', [id]);
    await limparSemana(origem);
    await limparSemana(destino);
  }
});

const celularUnico = () => `129${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
const mascarado = (c: string) => `(${c.slice(0, 2)}) ${c.slice(2, 7)}-${c.slice(7)}`;

/** Ficha manual com uma reserva futura bem adiante (fora dos dias que o site oferece). */
async function fichaManual() {
  const nome = `Íris ${nomeUnico()}`;
  const celular = celularUnico();
  const [{id}] = await consultar<{id: string}>(
    "insert into public.clientes (origem, nome, celular, email) values ('manual', $1, $2, 'iris@exemplo.com') returning id",
    [nome, celular],
  );
  let ag: {id: string} | undefined;
  for (let t = 0; t < 5 && !ag; t++) {
    [ag] = await consultar<{id: string}>(
      `insert into public.agendamentos (cliente_id, servico_id, inicio, duracao_min, intervalo_min, origem, preco_centavos, prazo_cancelamento_horas)
       values ($1, (select id from public.servicos where slug = 'gel'), now() + interval '90 days' + (random() * 100000)::int * interval '1 minute', 60, 0, 'manual', 10000, 24)
       on conflict do nothing returning id`,
      [id],
    );
  }
  return {id, nome, celular, reserva: ag!.id};
}

async function abrirClientes(page: Page) {
  await entrarNoPainel(page, await criarAdminApi());
  await irPeloMenu(page, 'Clientes');
  await expect(page.getByRole('heading', {name: 'Clientes', level: 1})).toBeVisible();
}

async function abrirFicha(page: Page, nome: string) {
  await page.getByLabel('Buscar por nome ou celular').fill(nome);
  await page.getByRole('button', {name: `Ver ficha de ${nome}`}).click();
  await expect(page.getByRole('heading', {name: nome})).toBeFocused();
}

test('clientes: a busca acha por nome sem acento e por celular com máscara; a ficha mostra o histórico', async ({page}) => {
  const c = await fichaManual();
  await abrirClientes(page);
  const busca = page.getByLabel('Buscar por nome ou celular');
  const item = page.getByRole('listitem').filter({hasText: c.nome});
  await busca.fill(c.nome.replace('Íris', 'iris'));
  await expect(item).toContainText('Manual');
  await expect(item).toContainText('1 reserva');
  await expect(item).toContainText(/Última reserva: .*\d{2}\/\d{2}\/\d{4} às/);
  await busca.fill(mascarado(c.celular));
  await expect(item).toBeVisible();
  await expect(page.getByRole('button', {name: /^Ver ficha de/})).toHaveCount(1);
  await esperarAnimacoes(page);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
  expect(new URL(page.url()).search).toBe('');
  await page.getByRole('button', {name: `Ver ficha de ${c.nome}`}).click();
  await expect(page.getByRole('listitem').filter({hasText: 'Confirmado'})).toContainText(/\d{2}\/\d{2}\/\d{4} às/);
  await esperarAnimacoes(page);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
});

test('clientes: editar a ficha manual grava', async ({page}) => {
  const c = await fichaManual();
  await abrirClientes(page);
  await abrirFicha(page, c.nome);
  await page.getByRole('button', {name: 'Editar dados'}).click();
  await page.getByRole('button', {name: 'Cancelar', exact: true}).click();
  await expect(page.getByRole('heading', {name: c.nome})).toBeFocused();
  await page.getByRole('button', {name: 'Apagar dados desta cliente'}).click();
  await page.getByRole('button', {name: 'Cancelar', exact: true}).click();
  await expect(page.getByRole('heading', {name: c.nome})).toBeFocused();
  await page.getByRole('button', {name: 'Editar dados'}).click();
  await page.getByLabel('Celular').fill('123');
  await page.getByRole('button', {name: 'Salvar dados'}).click();
  await expect(page.getByLabel('Celular')).toBeFocused();
  const celular = celularUnico();
  await page.getByLabel('Nome').fill(`${c.nome} nova`);
  await page.getByLabel('Celular').fill(mascarado(celular));
  await page.getByLabel('E-mail (opcional)').fill('sem-arroba');
  await page.getByRole('button', {name: 'Salvar dados'}).click();
  await expect(page.getByLabel('E-mail (opcional)')).toBeFocused();
  await expect(page.getByLabel('E-mail (opcional)')).toHaveAttribute('aria-invalid', 'true');
  await page.getByLabel('E-mail (opcional)').fill('');
  await page.getByRole('button', {name: 'Salvar dados'}).click();
  await expect(page.getByRole('heading', {name: `${c.nome} nova`})).toBeVisible();
  expect(await consultar('select nome, celular, email from public.clientes where id = $1', [c.id])).toEqual([
    {nome: `${c.nome} nova`, celular, email: null},
  ]);
});

test('clientes: apagar a ficha manual confirma antes, roda uma vez, cancela a reserva e some da lista', async ({page}) => {
  const c = await fichaManual();
  await abrirClientes(page);
  await abrirFicha(page, c.nome);
  const pedidos: string[] = [];
  page.on('request', (r) => r.method() === 'POST' && r.url().includes('admin_anonimizar') && pedidos.push(r.url()));
  await page.getByRole('button', {name: 'Apagar dados desta cliente'}).click();
  const confirmacao = page.getByRole('group', {name: `Apagar os dados de ${c.nome}?`});
  await expect(confirmacao).toBeFocused();
  await expect(confirmacao).toContainText(c.celular);
  await expect(confirmacao).toContainText(/Nome, celular e e-mail.*horários futuros.*cancelados.*sem identificação/s);
  await esperarAnimacoes(page);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
  expect(pedidos).toEqual([]);
  await segurar(confirmacao.getByRole('button', {name: 'Segure para apagar os dados'}));
  await expect(page.getByRole('status')).toHaveText('Dados apagados. Horários futuros, se havia, foram cancelados.');
  await page.getByLabel('Buscar por nome ou celular').fill(c.nome);
  await expect(page.getByText('Ninguém encontrado.')).toBeVisible();
  expect(pedidos).toHaveLength(1);
  expect(await consultar('select nome, celular, email, anonimizado_em is not null as a from public.clientes where id = $1', [c.id])).toEqual([
    {nome: null, celular: null, email: null, a: true},
  ]);
  expect(await consultar('select status from public.agendamentos where id = $1', [c.reserva])).toEqual([{status: 'cancelado'}]);
});

test('clientes: redefinir a senha confirma antes, mostra a provisória uma vez e derruba a antiga', async ({page, context}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const nome = nomeUnico();
  const {email} = await criarContaApi(nome);
  const antiga = await sessaoApi(email);
  const [{id}] = await consultar<{id: string}>('select id from public.clientes where nome = $1', [nome]);

  // a função de verdade recusa quem não é administradora com aal2
  const admin = await criarAdminApi();
  expect(await redefinirSenhaApi(id)).toBe(401);
  expect(await redefinirSenhaApi(id, antiga.access_token)).toBe(401);
  expect(await redefinirSenhaApi(id, (await sessaoApi(admin.email)).access_token)).toBe(401); // aal1
  expect((await tentarEntrarApi(email)).status).toBe(200);

  await entrarNoPainel(page, admin);
  await irPeloMenu(page, 'Clientes');
  await abrirFicha(page, nome);
  await page.getByRole('button', {name: 'Redefinir senha'}).click();
  await expect(page.getByRole('group', {name: `Redefinir a senha de ${nome}?`})).toContainText(
    'A senha antiga deixa de funcionar. Confira pelo WhatsApp que é a própria cliente antes.',
  );
  await segurar(page.getByRole('button', {name: 'Segure para redefinir a senha'}));
  const campo = page.getByTestId('senha-provisoria');
  await expect(campo).toHaveText(/^[A-Za-z0-9]{16}$/);
  const provisoria = (await campo.textContent())!;
  await expect(page.getByText('some quando você sair desta tela')).toBeVisible();
  await esperarAnimacoes(page);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);

  await page.getByRole('button', {name: 'Copiar senha'}).click();
  await expect(page.getByRole('status')).toHaveText('Senha copiada.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(provisoria);
  expect(await page.evaluate(() => JSON.stringify([{...localStorage}, {...sessionStorage}]))).not.toContain(provisoria);

  expect((await tentarEntrarApi(email)).codigo).toBe('invalid_credentials');
  expect((await tentarEntrarApi(email, provisoria)).status).toBe(200);
  expect(await renovarApi(antiga.refresh_token)).toBe(400); // a sessão antiga foi encerrada

  await page.getByRole('button', {name: 'Voltar para a lista'}).click();
  await abrirFicha(page, nome);
  await expect(page.getByRole('button', {name: 'Redefinir senha'})).toBeVisible();
  await expect(campo).toHaveCount(0);
});

test('clientes: falha ao redefinir a senha mostra o aviso e nenhuma senha; ficha manual não tem o botão', async ({page}) => {
  const nome = nomeUnico();
  await criarContaApi(nome);
  const manual = await fichaManual();
  await page.route('**/functions/v1/redefinir-senha', (r) =>
    r.request().method() === 'OPTIONS' ? r.continue() : r.fulfill({status: 500, json: {ok: false}, headers: {'access-control-allow-origin': '*'}}),
  );
  await abrirClientes(page);
  await abrirFicha(page, manual.nome);
  await expect(page.getByRole('button', {name: 'Redefinir senha'})).toHaveCount(0);
  await page.getByRole('button', {name: 'Voltar para a lista'}).click();
  await abrirFicha(page, nome);
  await page.getByRole('button', {name: 'Redefinir senha'}).click();
  await segurar(page.getByRole('button', {name: 'Segure para redefinir a senha'}));
  await expect(page.getByRole('alert').filter({hasText: 'Não foi possível redefinir a senha.'})).toBeVisible();
  await expect(page.getByTestId('senha-provisoria')).toHaveCount(0);
});

test('clientes: a senha de administradora não se redefine, nem a própria nem a de outra', async ({page}) => {
  const comNome = async (email: string) => {
    const nome = nomeUnico();
    const [{id}] = await consultar<{id: string}>(
      'update public.clientes set nome = $1 where user_id = (select id from auth.users where email = $2) returning id',
      [nome, email],
    );
    return {id, nome, email};
  };
  const admin = await criarAdminApi();
  const propria = await comNome(admin.email);
  const outra = await comNome((await criarAdminApi()).email);
  await entrarNoPainel(page, admin);
  await irPeloMenu(page, 'Clientes');

  await abrirFicha(page, propria.nome);
  await expect(page.getByText('Esta cliente tem conta')).toBeVisible();
  await expect(page.getByRole('button', {name: 'Redefinir senha'})).toHaveCount(0);

  // a de outra administradora o painel não sabe distinguir: quem recusa é o banco
  await page.getByRole('button', {name: 'Voltar para a lista'}).click();
  await abrirFicha(page, outra.nome);
  await page.getByRole('button', {name: 'Redefinir senha'}).click();
  await expect(page.getByText('Se sair desta tela antes de a senha aparecer')).toBeVisible();
  const resposta = page.waitForResponse((r) => r.url().endsWith('/functions/v1/redefinir-senha') && r.request().method() === 'POST');
  await segurar(page.getByRole('button', {name: 'Segure para redefinir a senha'}));
  expect((await resposta).status()).toBe(404);
  await expect(page.getByRole('alert').filter({hasText: 'Não dá para redefinir a senha desta ficha.'})).toBeVisible();
  await expect(page.getByTestId('senha-provisoria')).toHaveCount(0);
  expect((await tentarEntrarApi(outra.email)).status).toBe(200);
});

test('clientes: ficha com conta é só leitura', async ({page}) => {
  const nome = nomeUnico();
  await criarContaApi(nome);
  await abrirClientes(page);
  await abrirFicha(page, nome);
  await expect(page.getByText('Esta cliente tem conta')).toBeVisible();
  await expect(page.getByText('Nenhuma reserva ainda.')).toBeVisible();
  await expect(page.getByRole('button', {name: /Apagar|Editar/})).toHaveCount(0);
});

test('clientes: ficha que já não existe volta para a lista atualizada com o aviso, ao salvar e ao apagar', async ({page}) => {
  const a = await fichaManual();
  const b = await fichaManual();
  const sumir = (id: string) => consultar('update public.clientes set nome = null, email = null, celular = null, anonimizado_em = now() where id = $1', [id]);
  await abrirClientes(page);
  await expect(page.getByRole('status')).toBeAttached();
  for (const [c, acoes] of [
    [a, ['Editar dados', 'Salvar dados']],
    [b, ['Apagar dados desta cliente', 'Segure para apagar os dados']],
  ] as const) {
    await abrirFicha(page, c.nome);
    await page.getByRole('button', {name: acoes[0]}).click();
    await sumir(c.id);
    await page.getByRole('button', {name: acoes[1]}).click({delay: acoes[1].startsWith('Segure') ? 1300 : 0});
    await expect(page.getByRole('alert')).toContainText('Não encontramos essa cliente.');
    await expect(page.getByRole('heading', {name: 'Clientes', level: 1})).toBeVisible();
    await page.getByLabel('Buscar por nome ou celular').fill(c.nome);
    await expect(page.getByText('Ninguém encontrado.')).toBeVisible();
  }
});

test('clientes: avisa quando a lista bate no limite de 1000 linhas', async ({page}) => {
  await page.route('**/rest/v1/resumo_clientes*', (r) =>
    r.fulfill({
      json: Array.from({length: 1000}, (_, i) => ({cliente_id: String(i), nome: `C ${i}`, celular: null, email: null, origem: 'manual', total_agendamentos: 0, ultimo_agendamento: null})),
    }),
  );
  await abrirClientes(page);
  await expect(page.getByText('A lista chegou ao limite de 1000 clientes')).toBeVisible();
});
