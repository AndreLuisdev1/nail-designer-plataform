import {expect, test, type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {consultar, criarAdminApi, criarContaApi, entrarNoPainel, esperarAnimacoes, irPeloMenu, SENHA} from './ajudantes';

async function entrar(page: Page, email: string) {
  await page.goto('/meus-agendamentos');
  await page.getByRole('tab', {name: 'Já tenho conta'}).click();
  await page.getByRole('textbox', {name: /^E-mail/}).fill(email);
  await page.getByLabel(/^Senha/).fill(SENHA);
  await page.getByRole('button', {name: 'Entrar e continuar'}).click();
}

/**
 * Atendimento já concluído, direto no banco (o horário passou e o cron ainda não existe no ambiente de teste).
 * Começa duas horas antes do atendimento mais antigo (e pelo menos dois dias atrás): um horário sorteado às vezes
 * caía em cima de outro e batia em agendamentos_sem_sobreposicao. Os e2e rodam com um worker, então não há corrida.
 */
async function concluidoDe(email: string) {
  const [a] = await consultar<{id: string}>(
    `insert into public.agendamentos (cliente_id, servico_id, inicio, duracao_min, intervalo_min, status, origem, preco_centavos, prazo_cancelamento_horas)
     select c.id, (select id from public.servicos where ativo limit 1), least(now() - interval '2 day', (select min(inicio) from public.agendamentos)) - interval '2 hour',
            60, 0, 'concluido', 'site', 15000, 48
     from public.clientes c where c.email = $1 returning id`,
    [email],
  );
  return a!.id;
}

test('a cliente avalia o atendimento concluído e a avaliação fica aguardando revisão', async ({page}) => {
  const conta = await criarContaApi('Carla Mendes');
  const agendamento = await concluidoDe(conta.email);
  await entrar(page, conta.email);

  const secao = page.getByRole('region', {name: 'Como foi seu atendimento?'});
  await expect(secao).toBeVisible();
  await esperarAnimacoes(page);
  expect((await new AxeBuilder({page}).analyze()).violations).toEqual([]);

  await secao.getByRole('button', {name: 'Enviar avaliação'}).click();
  await expect(secao.getByText('Escolha uma nota de 1 a 5.')).toBeVisible();

  await secao.locator('label').filter({has: page.getByLabel('5 de 5')}).click();
  await secao.getByLabel('Comentário (opcional)').fill('Amei o formato, durou semanas.');
  await secao.getByRole('checkbox', {name: /Autorizo a Rachel/}).check();
  await secao.getByRole('button', {name: 'Enviar avaliação'}).click();

  await expect(page.getByText('Obrigada pela avaliação!')).toBeVisible();
  await expect(secao).toHaveCount(0);
  expect(
    await consultar(
      'select nota, comentario, autoriza_publicacao, nome_exibicao, status from public.feedbacks where agendamento_id = $1',
      [agendamento],
    ),
  ).toEqual([
    {nota: 5, comentario: 'Amei o formato, durou semanas.', autoriza_publicacao: true, nome_exibicao: 'Carla', status: 'pendente'},
  ]);

  await page.reload();
  await entrar(page, conta.email);
  await expect(page.getByRole('region', {name: 'Próximos'})).toBeVisible();
  await expect(page.getByRole('region', {name: 'Como foi seu atendimento?'})).toHaveCount(0);
});

test('a Rachel publica a avaliação e ela aparece no início do site; ocultar tira de lá', async ({page}) => {
  const conta = await criarContaApi('Dora Lima');
  const agendamento = await concluidoDe(conta.email);
  const texto = `Atendimento ótimo ${Date.now()}`;
  await consultar(
    `insert into public.feedbacks (agendamento_id, cliente_id, nota, comentario, autoriza_publicacao, nome_exibicao)
     select a.id, a.cliente_id, 4, $2, true, 'Dora' from public.agendamentos a where a.id = $1`,
    [agendamento, texto],
  );

  await page.goto('/');
  await expect(page.getByText(texto)).toHaveCount(0); // pendente não aparece

  const admin = await criarAdminApi();
  await entrarNoPainel(page, admin);
  await irPeloMenu(page, 'Avaliações');
  const cartao = page.getByRole('listitem').filter({hasText: texto});
  await expect(cartao.getByText('Aguardando revisão')).toBeVisible();
  await expect(cartao.getByText('A cliente autorizou a publicação.')).toBeVisible();
  await cartao.getByRole('button', {name: 'Publicar no site'}).click();
  await expect(cartao.getByText('Publicada no site')).toBeVisible();

  await page.goto('/');
  await expect(page.getByRole('heading', {name: 'O que dizem as clientes'})).toBeVisible();
  const depoimento = page.getByRole('listitem').filter({hasText: texto});
  await expect(depoimento).toContainText('Dora');
  await expect(depoimento.getByRole('img', {name: 'Nota 4 de 5'})).toBeVisible();

  await page.goto('/painel/avaliacoes');
  await page.getByRole('listitem').filter({hasText: texto}).getByRole('button', {name: 'Tirar do site'}).click();
  await expect(page.getByRole('listitem').filter({hasText: texto}).getByText('Oculta')).toBeVisible();
  await page.goto('/');
  await expect(page.getByText(texto)).toHaveCount(0);
});
