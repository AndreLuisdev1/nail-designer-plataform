# Troca para Nuxt 4 + shadcn-vue: plano de execução

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reescrever o site atual (Next.js + React + Astryx em `src/`) em Nuxt 4 + Vue 3 + shadcn-vue dentro de `frontend/`, com o mesmo comportamento, visual equivalente e a mesma régua de testes.

**Architecture:** App Nuxt autocontido em `frontend/` gerado como HTML estático (`nuxt generate`). Tokens continuam em `design-system/tokens.json` → `tokens.css`; `frontend/app/assets/css/main.css` liga as variáveis do shadcn-vue e o `@theme` do Tailwind a esses tokens. A lógica pura da agenda migra sem mudança; o e2e atual é o contrato.

**Tech Stack:** Nuxt 4.7, Vue 3, TypeScript estrito, shadcn-vue 2.9 (`shadcn-nuxt`, Reka UI 2.12), Tailwind v4.3 (`@tailwindcss/vite`), `lucide-vue-next`, `@internationalized/date`, Vitest, Playwright + `@axe-core/playwright`, `@nuxt/eslint` + Prettier.

**Spec:** `docs/superpowers/specs/2026-11-28-troca-para-nuxt-shadcn-vue-design.md`

## Global Constraints

- Componentes de interface só do shadcn-vue, adicionados por `npx shadcn-vue@latest add <nome>` dentro de `frontend/`. Nunca escritos à mão. Ler a doc do componente antes de usar.
- Cor, fonte, tamanho de texto, raio e sombra só por token. Espaçamento e tamanho podem usar a escala padrão do Tailwind (passo 0,25rem). Proibido valor arbitrário (`[...]`) e hex/px soltos fora de `main.css`/`tokens.css`.
- Variações visuais ficam nas variantes `cva` do componente em `app/components/ui/`, não nas páginas.
- Nenhuma fonte, script ou requisição de terceiros em tempo de execução. Fontes de `frontend/public/fonts/`.
- Nunca emoji como ícone. Nunca dado fictício sem o selo "Exemplo".
- Nada pessoal em `localStorage`, `sessionStorage` ou URL.
- WCAG 2.2 AA; mobile primeiro, margem lateral de 16 px, nenhuma rolagem horizontal em 320 e 390 px.
- Textos de interface idênticos aos do site atual (copiar de `src/`). Melhoria de texto vira pendência anotada.
- `<html lang="pt-BR">`, `robots: noindex, nofollow`, `themeColor` = `primitive.color.taupe.50` do `tokens.json`.
- Commits: Conventional Commits em português no imperativo, terminando com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Branch `feat/nuxt-shadcn-vue` a partir de `feat/ci-cd`.
- Toda dependência nova justificada no commit (ponytail).
- Ao fim de cada tarefa, o subagente `documentador` acrescenta uma seção ao `O-QUE-FOI-FEITO.md` (raiz, fora do Git) em linguagem simples, para um dev júnior, e atualiza `frontend/tests/README.md` quando a tarefa mexer em testes.

## Review Focus

1. **Hidratação sob a CSP real:** página estática renderiza, mas Reka/Nuxt quebra no navegador por CSP ou por diferença servidor/cliente (data e hora). Esperado: zero erro no console em todas as páginas. Teste: tarefa 3 (e2e lê o console).
2. **Hora do servidor vs. hora da visitante:** HTML gerado no build não pode trazer horários "próximos" congelados do dia do build. Esperado: horários só aparecem no navegador (skeleton no HTML). Teste: tarefa 5.
3. **Calendário em 320 px com dias sem horário:** dias sem vaga não clicáveis e anunciados como indisponíveis. Esperado: nenhum dia sem vaga selecionável. Teste: tarefa 6.
4. **Trocar de serviço depois de escolher horário:** horário escolhido some se não couber no novo serviço. Esperado: igual ao atual (`setHora('')` ao trocar serviço). Teste: tarefa 6.
5. **Rota inexistente no site estático:** `/qualquer-coisa` no Cloudflare Pages precisa servir a 404 com o layout. Esperado: `404.html` gerado e servido pelo servidor de teste com status 404. Teste: tarefa 4.

---

### Task 1: Esqueleto Nuxt em `frontend/` com a lógica pura migrada

**Files:**
- Create: `frontend/package.json`, `frontend/nuxt.config.ts`, `frontend/tsconfig.json`, `frontend/eslint.config.mjs`, `frontend/vitest.config.ts`, `frontend/app/app.vue`, `frontend/app/pages/index.vue` (provisória, só um `<h1>`)
- Move (git mv): `src/features/agendamento/lib/{agenda,parametros,validacao}.ts` e `*.test.ts` → `frontend/app/features/agendamento/lib/`; `src/data/*.ts` → `frontend/app/data/`; `public/fonts/*` → `frontend/public/fonts/`; `.prettierrc.json`, `.prettierignore` → `frontend/`
- Test: os três `*.test.ts` movidos

**Interfaces:**
- Produces: alias `~/` = `frontend/app/`; scripts `dev`, `generate`, `lint`, `typecheck` (`nuxi typecheck`), `test` (`vitest run`), `format`; módulos de dados com os mesmos nomes exportados de hoje (`marca`, `linkWhatsApp`, `linkTelefone`, `servicos`, `buscarServico`, `trabalhos`, `expediente`, `regras`, `cupons`, `reservasDeExemplo`).

- [ ] **Step 1:** `git checkout feat/ci-cd && git checkout -b feat/nuxt-shadcn-vue`. Confirmar que `git status` só mostra `CLAUDE.md` modificado (fim de linha) e não commitar isso.
- [ ] **Step 2:** Criar o app com `npx nuxi@latest init frontend --packageManager npm --gitInit false` (template mínimo), ajustar `nuxt.config.ts`: `compatibilityDate` atual, `typescript.strict: true`, `app.head.htmlAttrs.lang = 'pt-BR'`, `nitro.prerender.crawlLinks: true` e rotas `/`, `/404.html`.
- [ ] **Step 3:** `git mv` dos arquivos listados. Trocar imports `@/data/...` e `@/features/...` por `~/data/...` e `~/features/...`; o resto do código não muda.
- [ ] **Step 4:** Instalar dev deps `vitest`, `@nuxt/eslint`, `eslint`, `prettier`. `vitest.config.ts` em ambiente `node`, `include: ['app/**/*.test.ts']`, alias `~` → `app`.
- [ ] **Step 5:** Rodar `npm test` em `frontend/`. Esperado: os mesmos 19 testes de antes passando, sem mudar asserção.
- [ ] **Step 6:** Rodar `npm run lint`, `npm run typecheck`, `npm run generate`. Esperado: sem erro; `.output/public/index.html` existe.
- [ ] **Step 7:** `.gitignore` da raiz ganha `frontend/.nuxt/`, `frontend/.output/`, `frontend/node_modules/`. Commit `chore(frontend): cria app Nuxt e move a lógica da agenda`.
- [ ] **Step 8:** documentador registra a tarefa no `O-QUE-FOI-FEITO.md` (o que é o Nuxt, por que `frontend/`, o que é auto-import) e cria `frontend/tests/README.md` com uma linha por teste de unidade dizendo o que ele garante.

### Task 2: Tokens ligados ao shadcn-vue e componentes base

**Files:**
- Create: `frontend/app/assets/css/main.css`, `frontend/components.json`, `frontend/app/lib/utils.ts` (gerado pela CLI), `frontend/app/components/ui/*` (gerados)
- Modify: `frontend/nuxt.config.ts` (módulo `shadcn-nuxt` com `componentDir: './app/components/ui'`, `css: ['~/assets/css/main.css']`, plugin `@tailwindcss/vite`), `frontend/package.json` (scripts `tokens`, `check:contrast`, `check:tokens`)

**Interfaces:**
- Consumes: `design-system/tokens.css` (gerado por `npm run tokens`).
- Produces: utilitários `bg-primary`, `text-primary-foreground`, `bg-background`, `text-foreground`, `text-muted-foreground`, `border-border`, `ring-ring`, `font-display` (Young Serif), `font-sans` (Jost), classes de tamanho `text-display-1..3`, `text-heading-1..3`, `text-large`, `text-supporting` com os valores de `--text-*` dos tokens, `rounded-*` e `shadow-*` dos tokens. Variantes: `Button` `variant: default | secondary | ghost | link`, `size: default | lg`; `Badge` `variant: exemplo`; `Toggle` com estado `data-[state=on]`.

- [ ] **Step 1:** `npm i -D tailwindcss @tailwindcss/vite shadcn-nuxt` e `npm i lucide-vue-next` (padrão do shadcn-vue). `npx shadcn-vue@latest init` (estilo padrão, cor base neutral, CSS em `app/assets/css/main.css`).
- [ ] **Step 2:** Escrever `main.css`: `@import 'tailwindcss'`; `@import` de `design-system/tokens.css` por caminho relativo; `@font-face` de Young Serif e Jost copiados de `src/app/globals.css`; variáveis do shadcn em `:root` apontando para as semânticas (`--primary: var(--button-primary-bg)`, `--primary-foreground: var(--button-primary-text)`, `--background: var(--color-background-body)` etc., conferindo os nomes reais em `tokens.css`); `@theme inline` sobrescrevendo `--color-*`, `--font-*`, `--text-*`, `--radius-*`, `--shadow-*`; a camada `base` de hoje (`scroll-padding-top`, `overflow-x: clip` no body, `overflow-wrap` no main). Se o `@import` relativo falhar no Vite, gerar a cópia com `npm run tokens -- -o frontend/app/assets/css/tokens.css` e registrar no commit.
- [ ] **Step 3:** Adicionar componentes pela CLI: `button card badge alert checkbox label input radio-group toggle stepper skeleton calendar sheet separator`. Se `field` e `item` existirem na CLI, adicionar também.
- [ ] **Step 4:** Ajustar variantes `cva` para reproduzir `src/theme/rachel.ts`: botão primário (fundo `--button-primary-bg`, texto `--button-primary-text`, contorno interno 1 px `--button-primary-border`, raio `--button-radius`), secundário (fundo, texto e contorno `--button-secondary-*`), `Toggle` desligado = secundário e ligado = primário com contorno 2 px `--button-selected-border` e `font-semibold`, `Badge` `exemplo` (`--sample-label-bg/-text/-border`), dia selecionado do `Calendar` igual ao `Toggle` ligado, célula do calendário com tamanho `min(var(--size-element-md), calc((100vw - 68px) / 7))` declarado como variável em `main.css` (é o único cálculo; vem de `rachel.ts`).
- [ ] **Step 5:** Scripts no `frontend/package.json`: `tokens` (gera `../design-system/tokens.css` pelo `../.claude/skills/design-system/scripts/generate-tokens.cjs`), `check:contrast` (`node ../design-system/scripts/check-contrast.mjs`), `check:tokens` (roda `validate-tokens.cjs --dir app/pages`, `app/components/layout`, `app/features`, `app/data` e os componentes próprios; não roda em `components/ui`, que usa a escala padrão permitida).
- [ ] **Step 6:** Rodar `npm run check:contrast` (esperado: 56 pares AA) e `npm run check:tokens` (esperado: zero violação). `npm run generate` sem erro.
- [ ] **Step 7:** Commit `feat(frontend): liga os tokens ao shadcn-vue e adiciona componentes base` (justificar `shadcn-nuxt`, `tailwindcss`, `lucide-vue-next`, `reka-ui`, `class-variance-authority`, `clsx`, `tailwind-merge` que a CLI instala).
- [ ] **Step 8:** documentador registra (o que é shadcn-vue, por que os componentes ficam dentro do projeto, como um token vira classe).

### Task 3: Servidor estático com os cabeçalhos de produção e e2e como contrato

**Files:**
- Create: `frontend/public/_headers`, `frontend/tests/e2e/servidor.mjs`, `frontend/tests/e2e/servidor.test.ts`, `frontend/playwright.config.ts`
- Move: `tests/e2e/site.spec.ts` → `frontend/tests/e2e/site.spec.ts`

**Interfaces:**
- Produces: `node tests/e2e/servidor.mjs <pasta> <porta>` serve arquivos estáticos; resolve `/rota` para `rota/index.html` ou `rota.html`; sem arquivo responde `404.html` com status 404; aplica a todos os caminhos os cabeçalhos do bloco `/*` de `public/_headers`; recusa caminhos fora da pasta (`..`).

- [ ] **Step 1:** `_headers` com os mesmos valores do `vercel.json` atual, no formato do Cloudflare Pages (bloco `/*`, uma linha `Nome: valor` por cabeçalho).
- [ ] **Step 2: teste que falha** em `servidor.test.ts` (Vitest, sobe o servidor numa pasta temporária com `index.html`, `sobre/index.html`, `404.html`):
  - `GET /` → 200 e cabeçalho `content-security-policy` igual ao do `_headers`;
  - `GET /sobre` → 200 com o conteúdo de `sobre/index.html`;
  - `GET /nao-existe` → 404 com o conteúdo de `404.html`;
  - `GET /../package.json` (requisição crua, sem normalizar) → 404 ou 400, nunca o arquivo.
- [ ] **Step 3:** Rodar `npx vitest run tests/e2e/servidor.test.ts`. Esperado: FAIL (módulo não existe). Ampliar `include` do Vitest para `tests/**/*.test.ts`.
- [ ] **Step 4:** Implementar `servidor.mjs` com `node:http`, `node:fs`, `node:path` (sem dependência). Tipos MIME só para `html css js mjs json svg woff2 png webp ico txt`.
- [ ] **Step 5:** Rodar o teste. Esperado: PASS.
- [ ] **Step 6:** `playwright.config.ts` igual ao atual, com `webServer.command: 'npm run generate && node tests/e2e/servidor.mjs .output/public 3100'`, `testDir: 'tests/e2e'`, `outputDir: 'tests/e2e/test-results'`, `testMatch: '*.spec.ts'`. `npm i -D @playwright/test @axe-core/playwright`.
- [ ] **Step 7:** No `site.spec.ts`, acrescentar ao teste por página: coletar `page.on('console')` de tipo `error` e `page.on('pageerror')`, esperado `[]` (Review Focus 1). Trocar só os seletores do Astryx: `.astryx-calendar-day:not([data-disabled])` → botões de dia habilitados dentro de `page.getByRole('grid')`; `.astryx-calendar *` → descendentes da raiz do calendário localizada por papel (`[role=application]` do Reka, conferir no DOM). Nenhuma asserção de comportamento muda.
- [ ] **Step 8:** Rodar `npm run test:e2e`. Esperado: FAIL em quase tudo (páginas ainda não existem). É o vermelho da troca.
- [ ] **Step 9:** Commit `test(frontend): serve o site estático com os cabeçalhos de produção nos e2e`.
- [ ] **Step 10:** documentador registra e acrescenta ao `tests/README.md` o servidor e cada teste do `site.spec.ts`.

### Task 4: Layout, 404 e páginas de conteúdo

**Files:**
- Create: `frontend/app/layouts/default.vue`, `frontend/app/error.vue`, `frontend/app/components/layout/{SiteHeader,SiteFooter,Faixa}.vue`, `frontend/app/components/{Exemplo,FotoExemplo,PrecoDuracao,TextoLegal,WhatsAppIcon}.vue`, `frontend/app/pages/{servicos,portfolio,sobre,contato,privacidade,termos}.vue`, `frontend/public/favicon.svg` (cópia de `design-system/brand/logo-simbolo.svg`)
- Modify: `frontend/app/app.vue`, `frontend/nuxt.config.ts` (head: título padrão `Rachel Ferreira Nail Designer · Alongamento de unhas com hora marcada`, `titleTemplate: '%s · Rachel Ferreira Nail Designer'`, descrição, favicon, preload das duas fontes com `crossorigin`, `theme-color`, `robots: noindex, nofollow`, Open Graph `pt_BR`)

**Interfaces:**
- Consumes: componentes e classes da Tarefa 2; dados da Tarefa 1.
- Produces: `<Faixa :label="string" fundo?="'marca'" compacta?>` (seção com `aria-labelledby`); `<Exemplo :label?="string">` (Badge `exemplo`, padrão "Exemplo"); `<PrecoDuracao :preco="number" :duracao-min="number">`; `<FotoExemplo :titulo="string">`; `<TextoLegal>` com slot; `<WhatsAppIcon>` (SVG `aria-hidden`). Cada página chama `useSeoMeta({title, description})` com os textos de `metadata` do arquivo Next correspondente.

- [ ] **Step 1:** Reescrever cada componente e página a partir do arquivo `.tsx` correspondente em `src/`, mesmo texto e mesma ordem de conteúdo, trocando Astryx pela tabela de componentes da spec. Header: monograma no celular, logo horizontal a partir de `sm`, link ativo com traço dourado inferior, menu do celular em `Sheet` do lado direito com título "Menu". Layout: link "Pular para o conteúdo" → `#conteudo`, `<main id="conteudo" tabindex="-1">`.
- [ ] **Step 2:** `error.vue` com o conteúdo de `src/app/not-found.tsx`; garantir que `nuxt generate` gera `404.html`.
- [ ] **Step 3:** Acrescentar ao `site.spec.ts`: `GET /pagina-que-nao-existe` → status 404, um `h1`, link para o início (Review Focus 5).
- [ ] **Step 4:** Rodar `npx playwright test -g "servicos|portfolio|sobre|contato|privacidade|termos|404"`. Esperado: PASS nos dois projetos (celular e desktop), sem violação do axe, sem erro no console.
- [ ] **Step 5:** `npm run check:tokens`, `lint`, `typecheck`. Esperado: sem erro.
- [ ] **Step 6:** Commit `feat(frontend): cria layout, 404 e páginas de conteúdo`.
- [ ] **Step 7:** documentador registra (layouts e páginas no Nuxt, `useSeoMeta`).

### Task 5: Página inicial com os próximos horários

**Files:**
- Create: `frontend/app/composables/useAgora.ts`, `frontend/app/features/agendamento/ProximosHorarios.vue`, `frontend/app/pages/index.vue` (substitui a provisória)

**Interfaces:**
- Consumes: `agoraEmSaoPaulo(): Agora` de `lib/agenda.ts`.
- Produces: `useAgora(): Ref<Agora | null>` (`null` no servidor e na geração estática; preenchido em `onMounted`, lido uma vez por carregamento, como hoje).

- [ ] **Step 1:** `useAgora` com `ref(null)` + `onMounted`; manter o comentário `shortcut:` de hoje.
- [ ] **Step 2:** `ProximosHorarios.vue` a partir de `ProximosHorarios.tsx`: grupo `role="group"` com rótulo "Serviço" feito de `Toggle` soltos com `aria-pressed`; tocar no marcado não desmarca; `Skeleton` enquanto `agora` é `null`.
- [ ] **Step 3:** `index.vue` a partir de `src/app/page.tsx`.
- [ ] **Step 4:** Acrescentar ao `site.spec.ts`: com JavaScript desligado (`test.use({javaScriptEnabled: false})`), `/` não contém nenhum link `Agendar ... em` (Review Focus 2).
- [ ] **Step 5:** Rodar `npx playwright test -g "^/:|seletor de serviço|JavaScript"`. Esperado: PASS.
- [ ] **Step 6:** Commit `feat(frontend): cria página inicial com os próximos horários`.
- [ ] **Step 7:** documentador registra (composable, por que a hora só existe no navegador).

### Task 6: Agendamento

**Files:**
- Create: `frontend/app/features/agendamento/Agendamento.vue`, `frontend/app/pages/agendar.vue`
- Modify: nenhum arquivo de `lib/` (se precisar, é sinal de que o comportamento mudou: parar e anotar)

**Interfaces:**
- Consumes: `lerParametros(params: {get(nome: string): string | null}, agora: Agora): Inicial`; `validarDados(d: Dados)`; `aplicarCupom`, `horariosLivres`, `proximosDias`, `formatarDataLonga`, `formatarDuracao`, `formatarPreco`; `useAgora()`.
- Produces: nada usado por outra tarefa.

- [ ] **Step 1:** `agendar.vue` passa a `lerParametros` um adaptador `{get: (n) => { const v = route.query[n]; return typeof v === 'string' ? v : null }}` (arrays da query são ignorados).
- [ ] **Step 2:** `Agendamento.vue` a partir de `Agendamento.tsx`, mesmo estado, mesmos textos e mesmas regras: `Stepper` com as quatro etapas (clicar em etapa anterior volta); serviço em `RadioGroup` com descrição e `PrecoDuracao`; dia em `Calendar` (Reka, locale `pt-BR`, dias sem horário livre marcados como indisponíveis); horários em `Toggle` soltos num `role="group"` rotulado `Horários livres em <data longa>`, altura 48 px; dados com `Input` + `Label` + mensagem de erro ligada por `aria-describedby` e `aria-invalid`; cupom; aceite obrigatório e promoções separado, desmarcado; revisão; confirmação com os dois `Alert`. Foco vai ao título da etapa quando a etapa muda (não ao abrir). Trocar de serviço limpa horário e cupom. Aviso de etapa incompleta em `role="alert"`.
- [ ] **Step 3:** Acrescentar ao `site.spec.ts`, no teste de 320 px: depois de escolher um horário, voltar à etapa "Serviço", escolher outro serviço e conferir que nenhum botão de horário está com `aria-pressed="true"` ao voltar à etapa de horários (Review Focus 4); e que todo dia com `data-unavailable` ou `data-disabled` não muda a seleção ao ser clicado (Review Focus 3).
- [ ] **Step 4:** Rodar `npm run test:e2e`. Esperado: a suíte inteira PASS nos dois projetos.
- [ ] **Step 5:** Commit `feat(frontend): cria o agendamento de demonstração`.
- [ ] **Step 6:** Rodar a skill `lgpd` sobre `Agendamento.vue` (base legal no aceite, promo separado, nada guardado). Corrigir o que apontar, commit `fix(frontend): ...` se houver.
- [ ] **Step 7:** documentador registra (estado reativo no lugar de `useState`, como o calendário decide dias indisponíveis) e atualiza `tests/README.md`.

### Task 7: Paridade visual e polimento

**Files:**
- Modify: só arquivos de `frontend/app/` que a comparação apontar

- [ ] **Step 1:** Subir o site antigo (`npm run build && npm run start -- -p 3200` na raiz, ainda presente) e o novo (`servidor.mjs` na 3100). Tirar capturas das 8 páginas em 390 × 844 e 1280 × 800 nos dois, salvar no scratchpad.
- [ ] **Step 2:** Comparar par a par. Diferença de cor, fonte, raio, espaçamento ou peso: corrigir no token/variante. Diferença que é escolha (o shadcn faz algo diferente e as duas formas são razoáveis, ex.: visual do Stepper ou do Calendar): montar exemplo lado a lado no navegador e perguntar ao dono antes de mudar.
- [ ] **Step 3:** Rodar `/impeccable` em modo crítica sobre as páginas novas; aplicar só o que for regressão em relação ao site antigo ou violação do DESIGN.md.
- [ ] **Step 4:** `npm run test:e2e` de novo. Esperado: PASS.
- [ ] **Step 5:** Commit `style(frontend): ajusta o visual ao site anterior`.
- [ ] **Step 6:** documentador registra.

### Task 8: Remove a stack antiga e ajusta o CI

**Files:**
- Delete: `src/`, `tests/` (raiz), `next.config.ts`, `next-env.d.ts`, `vercel.json`, `.vercelignore`, `postcss.config.mjs`, `tsconfig.json`, `tsconfig.tsbuildinfo`, `eslint.config.mjs`, `vitest.config.ts`, `playwright.config.ts`, `package.json`, `package-lock.json` (raiz), pastas `.next/`, `out/`, `.vercel/`, `node_modules/` (raiz)
- Modify: `.github/workflows/ci.yml`, `.gitignore`, `CLAUDE.md`, `AGENTS.md`

- [ ] **Step 1:** Antes de apagar: `npx astryx init --remove-agents` (tira o bloco ASTRYX do `CLAUDE.md` e do `AGENTS.md`). Conferir o diff; se o `AGENTS.md` ficar vazio, apagar.
- [ ] **Step 2:** Apagar os arquivos listados.
- [ ] **Step 3:** `ci.yml`: job `verificar` com `defaults.run.working-directory: frontend`, `cache-dependency-path: frontend/package-lock.json`; passos `npm ci --ignore-scripts`, `npm audit --audit-level=high`, `lint`, `typecheck`, `test`, `check:contrast`, `check:tokens`, `generate`, `npx playwright install --with-deps chromium`, `test:e2e`. Remover o job `deploy` e o `"git"` do `vercel.json` (o arquivo sai). Se `--ignore-scripts` impedir o `nuxi prepare`, rodar `npx nuxi prepare` como passo explícito.
- [ ] **Step 4:** `.gitignore`: remover seções Next.js e Vercel; manter o resto.
- [ ] **Step 5:** Rodar em `frontend/` a sequência exata do CI. Esperado: tudo verde; colar a saída resumida no commit.
- [ ] **Step 6:** Commit `refactor: remove Next.js e Astryx e roda o CI em frontend/`.
- [ ] **Step 7:** documentador registra.

### Task 9: Documentação

**Files:**
- Modify: `CLAUDE.md` (seção "Stack de UI" pelas regras novas da spec; "Tokens e tema" e "Skills" sem Astryx), `README.md` (mapa de pastas, comandos dentro de `frontend/`), `DESIGN.md` (seções 4, 6, 8, 10 e onde citar Astryx/Next/Vercel; hospedagem Cloudflare Pages), `PRODUCT.md` (Stack; trocar "Direção visual ... rosé e nude" pela paleta dourada já escolhida, se ainda estiver assim), `.claude/agents/documentador.md` (se citar a stack), `frontend/tests/README.md` (revisão final)

- [ ] **Step 1:** Despachar o subagente `documentador` com a lista acima, a spec e o diff da branch. Toda afirmação conferida no repositório.
- [ ] **Step 2:** `grep -rniE "astryx|next\.js|nextjs|react|vercel" --exclude-dir={node_modules,.git,.nuxt,.output} .` Esperado: só menções históricas explícitas (ex.: "antes usava Next.js") e o `O-QUE-FOI-FEITO.md`.
- [ ] **Step 3:** Commit `docs: atualiza a documentação para Nuxt e shadcn-vue`.

### Task 10: Revisão de segurança, revisão de código e PR

- [ ] **Step 1:** Skills `frontend-security` e `review-security` sobre o diff `main...feat/nuxt-shadcn-vue`. Corrigir o que for real; commit por correção.
- [ ] **Step 2:** Revisão de código da branch inteira (superpowers:requesting-code-review). Corrigir o que for real.
- [ ] **Step 3:** Rodar a sequência do CI de novo. Esperado: verde.
- [ ] **Step 4:** Capturas novas em `docs/capturas/` (início e agendar, celular e desktop, `.webp`), substituindo as da paleta antiga.
- [ ] **Step 5:** Perguntar ao dono antes de `git push` e de abrir o PR (o `gh` ainda não tem login). PR para `main` com Resumo, O que mudou, Como testar, Capturas, terminando em `🤖 Generated with [Claude Code](https://claude.com/claude-code)`; texto revisado pelo documentador.
- [ ] **Step 6:** documentador fecha a seção da troca no `O-QUE-FOI-FEITO.md` com o que ficou pendente.
