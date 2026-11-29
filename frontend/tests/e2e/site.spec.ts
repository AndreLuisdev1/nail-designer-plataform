import {expect, test} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const paginas = ['/', '/servicos', '/portfolio', '/agendar', '/sobre', '/contato', '/privacidade', '/termos'];

for (const caminho of paginas) {
  test(`${caminho}: acessível, sem rolagem horizontal e sem terceiros`, async ({page}) => {
    const externas: string[] = [];
    const erros: string[] = [];
    // Erro no console pega hidratação quebrada e bloqueio da CSP (o servidor dos e2e aplica a de produção).
    page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
    page.on('pageerror', (e) => erros.push(e.message));
    page.on('request', (r) => {
      const host = new URL(r.url()).hostname;
      if (!['localhost', '127.0.0.1'].includes(host) && !r.url().startsWith('data:')) externas.push(r.url());
    });
    await page.goto(caminho);
    await expect(page.locator('h1')).toHaveCount(1);

    const axe = await new AxeBuilder({page})
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);

    for (const largura of [320, 390]) {
      await page.setViewportSize({width: largura, height: 800});
      const sobra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(sobra, `rolagem horizontal em ${largura}px`).toBe(0);
      // O body tem overflow-x: clip, que esconde o excesso em vez de mostrá-lo: por isso medimos cada elemento.
      const fora = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        return [...document.querySelectorAll('main *')]
          .filter((e) => e.getBoundingClientRect().right > vw + 1)
          .slice(0, 3)
          .map((e) => `${e.tagName}.${String(e.className).split(' ')[0]}`);
      });
      expect(fora, `elemento além da borda em ${largura}px`).toEqual([]);
    }
    expect(externas).toEqual([]);
    expect(erros).toEqual([]);
  });
}

test('rota inexistente responde 404 com a página de erro e o layout', async ({page}) => {
  const erros: string[] = [];
  // O próprio documento vem com 404 (é o esperado); qualquer outro erro no console é falha.
  page.on(
    'console',
    (m) => m.type() === 'error' && !m.text().includes('status of 404') && erros.push(m.text()),
  );
  page.on('pageerror', (e) => erros.push(e.message));
  const resposta = await page.goto('/pagina-que-nao-existe');
  expect(resposta?.status()).toBe(404);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.getByRole('heading', {level: 1, name: 'Página não encontrada'})).toBeVisible();
  await expect(page.getByRole('main').getByRole('link', {name: 'Ir para o início'})).toBeVisible();
  // Cabeçalho global também na página de erro: favicon, noindex e título.
  await expect(page.locator('link[rel=icon]')).toHaveCount(1);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(page).toHaveTitle('Página não encontrada · Rachel Ferreira Nail Designer');
  expect(erros).toEqual([]);
});

test('agendamento a partir de um horário da página inicial', async ({page}) => {
  await page.goto('/');
  await page
    .getByRole('link', {name: /^Agendar Alongamento em gel em/})
    .first()
    .click();
  await expect(page.getByRole('heading', {name: 'Seus dados'})).toBeVisible();

  // Enviar vazio mostra como corrigir cada campo.
  await page.getByRole('button', {name: 'Continuar'}).click();
  await expect(page.getByText('Digite seu nome.', {exact: true})).toBeVisible();
  await expect(
    page.getByText('Digite o celular com DDD, por exemplo 11 91234-5678.', {exact: true}),
  ).toBeVisible();

  await page.getByRole('textbox', {name: /^Nome/}).fill('Ana Souza');
  await page.getByRole('textbox', {name: /^E-mail/}).fill('ana@exemplo.com');
  await page.getByRole('textbox', {name: /^Celular com DDD/}).fill('11 91234-5678');
  await page.getByRole('textbox', {name: /^Cupom/}).fill('bemvinda10');
  await page.getByRole('button', {name: 'Aplicar'}).click();
  await expect(page.getByText('Cupom BEMVINDA10 aplicado: 10% de desconto.')).toBeVisible();
  await page.getByRole('checkbox', {name: /Li e aceito os termos de uso/}).check();
  await expect(page.getByRole('checkbox', {name: /promoções/})).not.toBeChecked();
  await page.getByRole('button', {name: 'Continuar'}).click();

  await expect(page.getByRole('heading', {name: 'Confira e confirme'})).toBeVisible();
  await expect(page.getByText('R$ 162 (era R$ 180)')).toBeVisible();
  await page.getByRole('button', {name: 'Confirmar agendamento'}).click();
  await expect(page.getByRole('heading', {name: 'Pronto, Ana.'})).toBeVisible();
  await expect(page.getByText('Isto é uma demonstração')).toBeVisible();

  // Nada pessoal no navegador (RNF-04) nem na URL. O Vue Router guarda posições de rolagem no
  // sessionStorage (só caminhos de página); o que importa é nenhum dado digitado ir parar lá.
  const guardado = await page.evaluate(() => JSON.stringify({...localStorage, ...sessionStorage}));
  for (const dado of ['Ana', 'ana@exemplo.com', '91234']) expect(guardado).not.toContain(dado);
  expect(page.url()).not.toContain('ana');
});

test('parâmetros de URL inválidos são ignorados', async ({page}) => {
  await page.goto('/agendar?servico=%3Cscript%3E&data=2099-01-01&hora=25:00');
  await expect(page.getByRole('heading', {name: 'Qual serviço você quer?'})).toBeVisible();
  await page.getByRole('button', {name: 'Continuar'}).click();
  await expect(page.getByRole('alert').filter({hasText: 'Escolha um serviço para continuar.'})).toBeVisible();
});

test('passo de horários cabe em 320 px: calendário inteiro e horários sem quebrar no meio', async ({
  page,
}) => {
  await page.setViewportSize({width: 320, height: 800});
  await page.goto('/agendar?servico=remocao');
  const grupo = page.getByRole('group', {name: /Horários livres em/});
  // Procura um dia com pelo menos 4 horários: com poucos, nada precisaria quebrar de linha e o teste não provaria nada.
  // Dias clicáveis do calendário (Reka: tabela role=application; dias role=button com data-disabled).
  const dias = page.locator(
    '[role=application] [role=button]:not([data-disabled]):not([data-unavailable]):not([data-outside-view])',
  );
  await expect(dias.first()).toBeVisible(); // o calendário só aparece depois da hidratação; sob carga demora
  for (let i = 0; i < (await dias.count()); i++) {
    await dias.nth(i).click();
    await grupo.getByRole('button').first().waitFor();
    if ((await grupo.getByRole('button').count()) >= 4) break;
  }
  await expect(grupo.getByRole('button').nth(3)).toBeVisible();

  const medidas = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    // Só o grupo de horários (o Stepper também tem role=group).
    const botoes = [...document.querySelectorAll('[role=group][aria-label^="Horários livres em"] button')];
    return {
      n: botoes.length,
      alturas: [...new Set(botoes.map((b) => Math.round(b.getBoundingClientRect().height)))],
      alemDaTela: [...document.querySelectorAll('[data-slot=calendar] *')].filter(
        (e) => e.getBoundingClientRect().right > vw + 1,
      ).length,
    };
  });
  expect(medidas.n).toBeGreaterThan(3);
  expect(medidas.alturas).toEqual([48]); // uma linha só por botão: "09:0 / 0" teria o dobro da altura
  expect(medidas.alemDaTela).toBe(0);

  await grupo.getByRole('button').first().click();
  await expect(grupo.getByRole('button').first()).toHaveAttribute('aria-pressed', 'true');
});

test('seletor de serviço da página inicial não parte palavras em 320 px', async ({page}) => {
  await page.setViewportSize({width: 320, height: 800});
  await page.goto('/');
  const grupo = page.getByRole('group', {name: 'Serviço'});
  await expect(grupo.getByRole('button').first()).toBeVisible();
  const alturas = await grupo
    .getByRole('button')
    .evaluateAll((bs) => [...new Set(bs.map((b) => Math.round(b.getBoundingClientRect().height)))]);
  expect(alturas, 'todos os botões com a mesma altura de uma linha').toHaveLength(1);

  await grupo.getByRole('button', {name: 'Alongamento em fibra de vidro'}).click();
  await expect(grupo.getByRole('button', {name: 'Alongamento em fibra de vidro'})).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(page.getByText('3 h · R$ 200')).toBeVisible();
  // tocar de novo no marcado não pode desmarcar (sempre há um serviço escolhido)
  await grupo.getByRole('button', {name: 'Alongamento em fibra de vidro'}).click();
  await expect(grupo.getByRole('button', {name: 'Alongamento em fibra de vidro'})).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test.describe('sem JavaScript', () => {
  test.use({javaScriptEnabled: false});

  test('a página inicial não traz horários do dia em que o site foi gerado', async ({page}) => {
    await page.goto('/');
    // O bloco existe no HTML estático, mas os horários dependem do relógio de quem visita.
    await expect(page.getByRole('heading', {name: 'Horários livres'})).toBeVisible();
    await expect(page.getByRole('link', {name: /^Agendar .+ em /})).toHaveCount(0);
  });

  test('a página 404 chega com o conteúdo no HTML', async ({page}) => {
    const resposta = await page.goto('/pagina-que-nao-existe');
    expect(resposta?.status()).toBe(404);
    await expect(page.getByRole('heading', {level: 1, name: 'Página não encontrada'})).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', {name: 'Ir para o início'})).toBeVisible();
  });
});

test('trocar de serviço desmarca o horário e dia sem vaga não pode ser escolhido', async ({page}) => {
  await page.goto('/agendar?servico=remocao');
  const dias = page.locator(
    '[role=application] [role=button]:not([data-disabled]):not([data-unavailable]):not([data-outside-view])',
  );
  await dias.first().click();
  const grupo = page.getByRole('group', {name: /Horários livres em/});
  await grupo.getByRole('button').first().click();
  await expect(grupo.getByRole('button').first()).toHaveAttribute('aria-pressed', 'true');

  // Dia sem vaga (fechado ou lotado, de hoje em diante; antes de hoje é outro motivo): desativado,
  // anunciado como tal, e clicar não muda o dia marcado. Procura no mês seguinte se o atual não tiver.
  const hoje = await page.evaluate(() =>
    new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Sao_Paulo'}).format(),
  );
  let semVaga: string | undefined;
  for (let mes = 0; mes < 2 && !semVaga; mes++) {
    const valores = await page
      .locator('[role=application] [role=button][data-disabled]:not([data-outside-view])')
      .evaluateAll((es) => es.map((e) => e.getAttribute('data-value') ?? ''));
    semVaga = valores.find((v) => v >= hoje);
    if (!semVaga) await page.getByRole('button', {name: 'Próximo mês'}).click();
  }
  expect(semVaga, 'nenhum dia sem vaga encontrado em dois meses').toBeTruthy();
  const dia = page.locator(`[role=application] [data-value="${semVaga}"]`);
  await expect(dia).toHaveAttribute('aria-disabled', 'true');
  await dia.click({force: true});
  await expect(dia).not.toHaveAttribute('data-selected');
  // O dia e o horário escolhidos antes continuam valendo.
  await expect(grupo.getByRole('button').first()).toHaveAttribute('aria-pressed', 'true');

  // Volta ao serviço, troca, e o horário escolhido antes some.
  await page.getByRole('button', {name: 'Voltar'}).click();
  await page.getByRole('radio', {name: /Alongamento em gel/}).click();
  await page.getByRole('button', {name: 'Continuar'}).click();
  await expect(page.getByRole('heading', {name: 'Escolha o dia e o horário'})).toBeVisible();
  await expect(page.locator('[aria-pressed="true"]')).toHaveCount(0);
  // E o horário saiu do estado, não só da tela: continuar pede o horário de novo.
  await page.getByRole('button', {name: 'Continuar'}).click();
  await expect(
    page.getByRole('alert').filter({hasText: 'Escolha o dia e o horário para continuar.'}),
  ).toBeVisible();
});

test('confirmação com zoom de 200% e nome começando com emoji', async ({page}) => {
  await page.setViewportSize({width: 320, height: 800});
  await page.goto('/agendar?servico=gel');
  await page
    .locator('[role=application] [role=button]:not([data-disabled]):not([data-outside-view])')
    .first()
    .click();
  await page
    .getByRole('group', {name: /Horários livres em/})
    .getByRole('button')
    .first()
    .click();
  await page.getByRole('button', {name: 'Continuar'}).click();
  await page.addStyleTag({content: 'html{font-size:200%!important}'});
  await page.getByRole('textbox', {name: /^Nome/}).fill('😀 Ana Souza');
  await page.getByRole('textbox', {name: /^E-mail/}).fill('ana@exemplo.com');
  await page.getByRole('textbox', {name: /^Celular/}).fill('(12) 99657-9458');
  await page.getByRole('checkbox', {name: /Li e aceito/}).check();
  await page.getByRole('button', {name: 'Continuar'}).click();
  await page.getByRole('button', {name: 'Confirmar agendamento'}).click();
  await expect(page.getByRole('heading', {name: 'Pronto, Ana.'})).toBeVisible();
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra, 'rolagem horizontal com letra em 200%').toBe(0);
});
