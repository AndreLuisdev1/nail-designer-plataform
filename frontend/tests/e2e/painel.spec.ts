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

async function abrirMarcar(page: Page) {
  await entrarNoPainel(page, await criarAdminApi());
  await page.getByRole('link', {name: 'Marcar', exact: true}).click();
  await expect(page.getByRole('heading', {name: 'Marcar horário'})).toBeVisible();
  const [{id}] = await consultar<{id: string}>("select id from public.servicos where slug = 'gel'");
  await page.getByLabel('Serviço').selectOption(id);
  return {servicoId: id, h: (await livres('gel'))[0]!};
}

async function escolherDia(page: Page, data: string) {
  const dia = page.locator(`[role=application] [role=button][data-value="${data}"]`);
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
  await expect(page.getByLabel('Hora (HH:MM)')).toHaveValue(h.hora);
  await page.getByRole('button', {name: 'Cliente nova'}).click();
  await page.getByLabel('Nome').fill(nome);
  await page.getByLabel('Celular').fill('(12) 99657-9458');
  await esperarAnimacoes(page);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);
  await page.getByRole('button', {name: 'Marcar horário'}).click();
  await expect(page.getByRole('heading', {name: 'Agenda'})).toBeVisible();
  expect(new URL(page.url()).searchParams.get('dia')).toBe(h.data);
  await expect(page.getByRole('listitem').filter({hasText: nome})).toBeVisible();
  expect(await reservaDe(nome)).toEqual([
    {origem: 'manual', preco_centavos: expect.any(Number), corigem: 'manual', celular: '12996579458', hora: h.hora},
  ]);
});

test('marcar para cliente existente achada pela busca (sem acento e pelo celular), hora fora das faixas', async ({page}) => {
  const nome = `Zé ${nomeUnico()}`;
  await criarContaApi(nome);
  const {h} = await abrirMarcar(page);
  await escolherDia(page, h.data);
  await page.getByLabel('Hora (HH:MM)').fill('01:00');
  await page.getByLabel('Buscar por nome ou celular').fill(nome.replace('Zé', 'ze'));
  await page.getByRole('button', {name: new RegExp(nome)}).click();
  await expect(page.getByText(`Cliente escolhida: ${nome}`)).toBeVisible();
  await page.getByRole('button', {name: 'Marcar horário'}).click();
  await expect(page.getByRole('heading', {name: 'Agenda'})).toBeVisible();
  const [r] = await reservaDe(nome);
  expect(r).toMatchObject({origem: 'manual', corigem: 'cadastro', hora: '01:00'});
  await expect(page.getByRole('listitem').filter({hasText: nome})).toBeVisible();
});

test('preço alterado em reais é o que fica gravado; preço inválido mostra erro no campo', async ({page}) => {
  const {h} = await abrirMarcar(page);
  const nome = nomeUnico();
  await escolherDia(page, h.data);
  await page.getByLabel('Hora (HH:MM)').fill('04:00');
  await page.getByRole('button', {name: 'Cliente nova'}).click();
  await page.getByLabel('Nome').fill(nome);
  await page.getByLabel('Celular').fill('12996579458');
  await page.getByLabel('Preço (R$)').fill('R$ 1,50x');
  await page.getByRole('button', {name: 'Marcar horário'}).click();
  await expect(page.getByText('Informe o valor em reais, por exemplo 180,50.')).toBeVisible();
  await expect(page.getByLabel('Preço (R$)')).toBeFocused();
  await page.getByLabel('Preço (R$)').fill('150,5');
  await page.getByRole('button', {name: 'Marcar horário'}).click();
  await expect(page.getByRole('heading', {name: 'Agenda'})).toBeVisible();
  expect((await reservaDe(nome))[0]).toMatchObject({preco_centavos: 15050});
});

test('trocar de cliente cadastrada para nova limpa o outro lado; horário ocupado mostra o aviso', async ({page}) => {
  const {h} = await abrirMarcar(page);
  const {token} = await criarContaApi(nomeUnico());
  expect((await reservarApi(token, 'gel', h)).status).toBe(200);
  await escolherDia(page, h.data);
  await page.getByLabel('Hora (HH:MM)').fill(h.hora);
  await page.getByRole('button', {name: 'Cliente nova'}).click();
  await page.getByLabel('Nome').fill(nomeUnico());
  await page.getByLabel('Celular').fill('12996579458');
  await page.getByRole('button', {name: 'Cliente já cadastrada'}).click();
  await page.getByRole('button', {name: 'Cliente nova'}).click();
  await expect(page.getByLabel('Nome')).toHaveValue('');
  await page.getByLabel('Nome').fill(nomeUnico());
  await page.getByLabel('Celular').fill('12996579458');
  await page.getByRole('button', {name: 'Marcar horário'}).click();
  await expect(page.getByRole('alert')).toContainText('Esse horário acabou de ser reservado');
});

const sufixo = () => Math.random().toString(36).slice(2, 8).replace(/\d/g, 'q');

/** Serviço e categoria próprios: os testes de serviços não mexem nas linhas de seed que os outros usam. */
async function criarServico(page: Page, opcoes: {preco?: string; mostrarDuracao?: boolean} = {}) {
  const nome = `Serv ${sufixo()}`;
  const categoria = `Cat ${sufixo()}`;
  await entrarNoPainel(page, await criarAdminApi());
  await page.getByRole('link', {name: 'Serviços', exact: true}).click();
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
  await page.getByLabel('Preço (R$)').fill('199');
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
  await page.getByRole('button', {name: 'Salvar serviço'}).click();
  await expect(page.getByText('Digite o nome, de 2 a 80 letras.')).toBeVisible();
  await expect(page.getByLabel('Nome', {exact: true})).toBeFocused();
  await page.getByLabel('Nome', {exact: true}).fill(nome);
  await page.getByLabel('Nome curto').fill('Outro');
  await page.getByLabel('Preço (R$)').fill('10');
  await page.getByLabel('Categoria', {exact: true}).selectOption({index: 1});
  await page.getByRole('button', {name: 'Salvar serviço'}).click();
  await expect(page.getByRole('alert')).toContainText('Já existe um serviço com esse endereço curto.');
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
