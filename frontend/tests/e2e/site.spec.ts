import {expect, test} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {cadastrarNaEtapa, emailNovo, esperarAnimacoes, SENHA, segurar} from './ajudantes';

const paginas = [
  '/',
  '/servicos',
  '/portfolio',
  '/agendar',
  '/sobre',
  '/contato',
  '/meus-agendamentos',
  '/privacidade',
  '/termos',
];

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
    // Serviços vêm do banco no navegador: o axe e as medidas precisam ver o conteúdo, não o esqueleto.
    await expect(page.locator('[data-slot=skeleton]')).toHaveCount(0);
    await esperarAnimacoes(page); // o axe mede contraste com a opacidade do momento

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
      // Conta como recortado de propósito só o que está dentro de um bloco do próprio main que corta o excesso
      // e cabe na tela (as fotos laterais do leque do portfólio); o body não vale como esse bloco.
      const fora = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const main = document.querySelector('main')!;
        const recortado = (e: Element) => {
          for (let a = e.parentElement; a && a !== main; a = a.parentElement) {
            const o = getComputedStyle(a).overflowX;
            if ((o === 'hidden' || o === 'clip') && a.getBoundingClientRect().right <= vw + 1) return true;
          }
          return false;
        };
        return [...main.querySelectorAll('*')]
          .filter((e) => e.getBoundingClientRect().right > vw + 1 && !recortado(e))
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
  // Favicon: o .ico e o SVG, uma vez cada (sem sobra do layout), e o ícone do iOS.
  await expect(page.locator('link[rel=icon][href="/favicon.ico"]')).toHaveCount(1);
  await expect(page.locator('link[rel=icon][type="image/svg+xml"]')).toHaveCount(1);
  await expect(page.locator('link[rel=icon]')).toHaveCount(2);
  await expect(page.locator('link[rel=apple-touch-icon]')).toHaveCount(1);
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

  // Sem conta não há "Continuar": enviar vazio mostra como corrigir cada campo.
  await expect(page.getByRole('button', {name: 'Continuar', exact: true})).toHaveCount(0);
  await page.getByRole('checkbox', {name: /Li e aceito/}).check(); // sem o aceite o botão fica desligado
  await page.getByRole('button', {name: 'Criar conta e continuar'}).click();
  await expect(page.getByText('Digite seu nome.', {exact: true})).toBeVisible();
  await expect(
    page.getByText('Digite o celular com DDD, por exemplo 11 91234-5678.', {exact: true}),
  ).toBeVisible();

  const email = emailNovo();
  await page.getByRole('textbox', {name: /^Nome/}).fill('Ana Souza');
  await page.getByRole('textbox', {name: /^E-mail/}).fill(email);
  await page.getByRole('textbox', {name: /^Celular com DDD/}).fill('11 91234-5678');
  await page.getByLabel(/^Senha/).fill(SENHA);
  await page.getByRole('checkbox', {name: /Li e aceito os termos de uso/}).check();
  await expect(page.getByRole('checkbox', {name: /promoções/})).toHaveCount(0);
  await page.getByRole('button', {name: 'Criar conta e continuar'}).click();

  await expect(page.getByRole('heading', {name: 'Confira e confirme'})).toBeVisible();
  await expect(page.getByText('R$ 180', {exact: true})).toBeVisible();
  await segurar(page.getByRole('button', {name: 'Segure para confirmar'}));
  await expect(page.getByRole('heading', {name: 'Pronto, Ana.'})).toBeVisible();
  await expect(page.getByText('demonstração')).toHaveCount(0);

  // Nada pessoal no navegador (RNF-04) nem na URL. O Vue Router guarda posições de rolagem no
  // sessionStorage (só caminhos de página); o que importa é nenhum dado digitado ir parar lá.
  const guardado = await page.evaluate(() => JSON.stringify({...localStorage, ...sessionStorage}));
  for (const dado of ['Ana', email, SENHA, '91234']) expect(guardado).not.toContain(dado);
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
  await cadastrarNaEtapa(page, {nome: '😀 Ana Souza'});
  await segurar(page.getByRole('button', {name: 'Segure para confirmar'}));
  await expect(page.getByRole('heading', {name: 'Pronto, Ana.'})).toBeVisible();
  const sobra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(sobra, 'rolagem horizontal com letra em 200%').toBe(0);
});

// Movimento (DESIGN.md › Movimento). O `animationstart` registra cada entrada quando ela começa, com o tempo e as
// propriedades animadas, sem depender de pegar a animação de 250 ms no meio do caminho.
async function registrarEntradas(page: import('@playwright/test').Page) {
  await page.addInitScript(() => {
    const lista: {nome: string; duracao: number; props: string[]}[] = [];
    (window as unknown as {__entradas: typeof lista}).__entradas = lista;
    document.addEventListener('animationstart', (e) => {
      if (!e.animationName.startsWith('entrada')) return;
      const a = (e.target as Element)
        .getAnimations()
        .find((x) => (x as CSSAnimation).animationName === e.animationName);
      const ef = a?.effect as KeyframeEffect;
      const props = new Set(ef.getKeyframes().flatMap((k) => Object.keys(k)));
      for (const p of ['offset', 'easing', 'composite', 'computedOffset']) props.delete(p);
      lista.push({nome: e.animationName, duracao: Number(ef.getTiming().duration), props: [...props].sort()});
    });
  });
}
const entradas = (page: import('@playwright/test').Page) =>
  page.evaluate(
    () => (window as unknown as {__entradas: {nome: string; duracao: number; props: string[]}[]}).__entradas,
  );

async function irParaOsDados(page: import('@playwright/test').Page) {
  await page.goto('/agendar?servico=remocao');
  const dias = page.locator(
    '[role=application] [role=button]:not([data-disabled]):not([data-unavailable]):not([data-outside-view])',
  );
  await dias.first().click();
  await page
    .getByRole('group', {name: /Horários livres em/})
    .getByRole('button')
    .first()
    .click();
  expect(await entradas(page), 'nada anima ao abrir a página nem ao escolher dia e horário').toEqual([]);
  await page.getByRole('button', {name: 'Continuar'}).click();
  await expect(page.getByRole('heading', {name: 'Seus dados'})).toBeVisible();
}

test('trocar de etapa anima só opacidade e transform, em 250 ms', async ({page}) => {
  await registrarEntradas(page);
  await irParaOsDados(page);
  await expect
    .poll(() => entradas(page))
    .toEqual([{nome: 'entrada', duracao: 250, props: ['opacity', 'transform']}]);
});

test('botão: transição sem `all`, e pressionar encolhe para 0.97', async ({page}) => {
  await page.goto('/agendar?servico=remocao');
  const botao = page.getByRole('button', {name: 'Continuar'});
  await expect(botao).toBeVisible();
  const prop = await botao.evaluate((b) => getComputedStyle(b).transitionProperty);
  expect(prop).not.toContain('all');
  expect(prop).toContain('scale');
  await botao.scrollIntoViewIfNeeded(); // o mouse não rola a página: fora da tela, o :active nunca dispara
  const caixa = (await botao.boundingBox())!;
  await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
  await page.mouse.down();
  await expect.poll(() => botao.evaluate((b) => getComputedStyle(b).scale)).toBe('0.97');
  await page.mouse.up();
});

test.describe('movimento reduzido', () => {
  test.use({reducedMotion: 'reduce'});

  test('a entrada vira só opacidade, no tempo rápido', async ({page}) => {
    await registrarEntradas(page);
    await irParaOsDados(page);
    await expect
      .poll(() => entradas(page))
      .toEqual([{nome: 'entrada-suave', duracao: 150, props: ['opacity']}]);
  });

  test('pressionar o botão não encolhe', async ({page}) => {
    await page.goto('/agendar?servico=remocao');
    const botao = page.getByRole('button', {name: 'Continuar'});
    await expect(botao).toBeVisible();
    await botao.scrollIntoViewIfNeeded(); // o mouse não rola a página: fora da tela, o :active nunca dispara
    const caixa = (await botao.boundingBox())!;
    await page.mouse.move(caixa.x + caixa.width / 2, caixa.y + caixa.height / 2);
    await page.mouse.down();
    // `scale: 1` só existe com o botão pressionado (sem :active o valor é `none`): prova que o :active chegou e que ele não encolhe.
    await expect.poll(() => botao.evaluate((b) => getComputedStyle(b).scale)).toBe('1');
    await page.mouse.up();
  });
});

// O Reka marca o menu com data-state=open|closed. Classes `data-open:` (do shadcn para outra biblioteca) nunca
// casavam, e a folha abria sem animação.
test('menu do celular: a folha anima em 250 ms e, com movimento reduzido, só faz fade', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'celular', 'o botão Menu só existe no celular');
  for (const reduzido of [false, true]) {
    await page.emulateMedia({reducedMotion: reduzido ? 'reduce' : 'no-preference'});
    await page.goto('/');
    await page.getByRole('button', {name: 'Menu'}).click();
    const folha = await page.evaluate(async () => {
      const el = document.querySelector('[data-slot=sheet-content]') as HTMLElement;
      await new Promise((r) => setTimeout(r, 30));
      return el.getAnimations().map((a) => {
        const ef = a.effect as KeyframeEffect;
        return {
          nome: (a as CSSAnimation).animationName,
          duracao: Number(ef.getTiming().duration),
          desloca: !String(ef.getKeyframes()[0]?.transform).includes('translate3d(0px, 0px, 0px)'),
        };
      });
    });
    expect(folha, `reduzido=${reduzido}`).toEqual([{nome: 'enter', duracao: 250, desloca: !reduzido}]);
    await page.keyboard.press('Escape');
  }
});

test('resumo lateral entra com a mesma animação da etapa (só no desktop, onde ele aparece)', async ({
  page,
}, info) => {
  test.skip(info.project.name !== 'desktop', 'o resumo lateral só aparece a partir de 1024 px');
  await registrarEntradas(page);
  await page.goto('/agendar');
  await page.getByRole('radio').first().check();
  await page.getByRole('button', {name: 'Continuar'}).click();
  await expect(page.getByRole('heading', {name: 'Resumo'})).toBeVisible();
  // uma entrada para o conteúdo da etapa, outra para o resumo; as duas iguais
  await expect.poll(async () => (await entradas(page)).length).toBe(2);
  expect(new Set((await entradas(page)).map((e) => JSON.stringify(e))).size).toBe(1);
});

// O Reka só emite data-state=checked. Classes `data-checked:` (do shadcn para outra biblioteca) nunca casavam,
// e o rádio e a caixa marcados ficavam brancos.
test('rádio e caixa marcados mudam de cor', async ({page}) => {
  const branco = 'rgb(255, 255, 255)';
  await page.goto('/agendar');
  const radio = page.getByRole('radio').first();
  await expect(radio).toHaveCSS('background-color', branco);
  await radio.check();
  await expect(radio).not.toHaveCSS('background-color', branco);

  await page.getByRole('button', {name: 'Continuar'}).click();
  await page
    .locator(
      '[role=application] [role=button]:not([data-disabled]):not([data-unavailable]):not([data-outside-view])',
    )
    .first()
    .click();
  await page
    .getByRole('group', {name: /Horários livres em/})
    .getByRole('button')
    .first()
    .click();
  await page.getByRole('button', {name: 'Continuar'}).click();
  const caixa = page.getByRole('checkbox', {name: /Li e aceito/});
  await expect(caixa).toHaveCSS('background-color', branco);
  await caixa.check();
  await expect(caixa).not.toHaveCSS('background-color', branco);
});

for (const caminho of ['/', '/agendar']) {
  test(`${caminho}: o rodapé não diz que o site é uma demonstração`, async ({page}) => {
    await page.goto(caminho);
    const rodape = page.getByRole('contentinfo');
    await expect(rodape).not.toContainText('são exemplos');
    await expect(rodape).not.toContainText('nada do que você preenche é enviado');
  });
}

test('/privacidade informa a retenção e /termos não promete o que o site não faz', async ({page}) => {
  await page.goto('/privacidade');
  await expect(page.locator('main')).toContainText('24 meses');
  await expect(page.locator('main')).toContainText('30 dias');
  await page.goto('/termos');
  await expect(page.locator('main')).not.toContainText('aguardando a aprovação');
  await expect(page.locator('main')).not.toContainText('pelo site');
});

test.describe('modo escuro', () => {
  test.use({colorScheme: 'dark'});

  test('segue o sistema, passa no axe e o botão troca e lembra a escolha', async ({page}) => {
    const erros: string[] = [];
    page.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
    await page.goto('/');
    await expect(page.locator('html')).toHaveClass(/dark/);
    await expect(page.locator('[data-slot=skeleton]')).toHaveCount(0);
    await esperarAnimacoes(page);
    const axe = await new AxeBuilder({page})
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);

    // No celular o botão fica no menu; no desktop, no topo.
    const menu = page.getByRole('button', {name: 'Menu'});
    if (await menu.isVisible()) await menu.click();
    await page.getByRole('button', {name: 'Modo escuro'}).click();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    // A mancha de tinta termina e não deixa rastro que atrapalhe a próxima troca.
    await expect(page.locator('html')).not.toHaveAttribute('data-tema-trocando');
    await expect(page.locator('[style*="view-transition-name"]')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('html')).not.toHaveClass(/dark/);
    expect(erros).toEqual([]);
  });
});
