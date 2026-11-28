# Troca do frontend: Next.js + Astryx para Nuxt 4 + shadcn-vue

Data: 28/11/2026. Estado: aprovado pelo dono em 28/11/2026, com um acréscimo: o documentador cria `frontend/tests/README.md` explicando em linguagem simples o que cada teste faz (unidade e navegador) e o mantém atualizado.

## Por que

O dono do projeto trabalha com Vue no dia a dia. Com React + Astryx ele depende de mim para revisar e manter o código; com Vue ele consegue sozinho. A troca não muda o produto: o site continua com as mesmas páginas, o mesmo visual, os mesmos dados de exemplo rotulados e as mesmas regras de acessibilidade e LGPD.

## Contexto que pesa na troca

A arquitetura final do produto (decidida em 28/11/2026, fora deste documento):

- Banco e login no Supabase (Postgres com RLS, Auth com código por e-mail para clientes e TOTP para o admin, RPC para conflito de horário, Storage para fotos). Sem backend próprio.
- Hospedagem do frontend no **Cloudflare Pages** (gratuito e permite uso comercial; a Vercel Hobby não permite). DNS na Cloudflare.
- WhatsApp fora do produto por enquanto (nem login, nem lembrete). Os links `wa.me` de contato no site continuam: são só links, não integração.

Consequência para o frontend: as páginas públicas precisam ser HTML estático (SEO, primeiro carregamento no celular) e as áreas de login, que virão depois, rodam só no navegador falando direto com o Supabase.

## Objetivos

1. Reescrever o site atual em Nuxt 4 + Vue 3 + shadcn-vue, dentro de `frontend/`, com o mesmo comportamento e visual equivalente.
2. Manter os tokens como fonte única (`design-system/tokens.json`), agora alimentando as variáveis do shadcn-vue.
3. Manter a régua de qualidade: lint, checagem de tipos, testes de unidade, contraste, e2e com axe em 320/390 px e desktop, sem rolagem horizontal, sem scripts e fontes de terceiros.
4. Corrigir toda a documentação (CLAUDE.md, AGENTS.md, README.md, DESIGN.md, PRODUCT.md, `.claude/agents/documentador.md` se citar a stack) e o CI.
5. O documentador registra cada etapa no `O-QUE-FOI-FEITO.md` (fora do Git), em linguagem simples.

## Não objetivos

- Backend, Supabase, login, painel admin (próxima fase).
- Deploy automático no Cloudflare Pages e proteção da `main` (Etapa 4, retomada depois desta troca).
- Mudar textos, páginas ou fluxo do agendamento. Melhorias que aparecerem viram pendência anotada, não entram aqui.

## Antiobjetivos (falha mesmo que "funcione")

- Visual pior que o atual: botões dourados, tipografia Young Serif + Jost, calendário que cabe em 320 px, horários que não quebram no meio.
- Página pública que chega vazia e só aparece com JavaScript.
- Classe Tailwind com valor solto (`bg-[#fff]`, `p-[13px]`) onde existe token.
- Componente de interface escrito do zero quando o shadcn-vue tem um.
- Regressão de acessibilidade (axe com violação, foco perdido ao trocar de etapa, estado só por cor).
- Dado pessoal guardado no navegador ou na URL.

## Abordagens consideradas

| Abordagem | Prós | Contras | Decisão |
|---|---|---|---|
| **A. Nuxt 4 + shadcn-vue, geração estática** | Equivalente direto do Next (rotas por arquivo), HTML pronto para o Google, `useSeoMeta`, áreas de login com `ssr: false` por rota | Convenções do Nuxt (auto-import, pastas fixas) | **Escolhida** pelo dono em 28/11/2026 |
| B. Vue 3 + Vite + Vue Router | Vue puro, sem mágica | SPA: HTML vazio, pior SEO; exigiria plugin de pré-renderização e de meta tags | Descartada |
| C. Nuxt também como backend (rotas de servidor) | Tudo num lugar | Contradiz "sem backend próprio" e prende a decisão | Descartada |

## O que foi decidido

### Stack do frontend

- Nuxt 4 (versão atual 4.7), Vue 3, TypeScript estrito, npm.
- shadcn-vue 2.x via módulo `shadcn-nuxt`, componentes Reka UI copiados para `frontend/app/components/ui/` pela CLI (`npx shadcn-vue@latest add <nome>`). Nunca escritos à mão.
- Tailwind v4 via `@tailwindcss/vite`.
- Ícones: `lucide-vue-next` (padrão do shadcn-vue). Ícone do WhatsApp continua um SVG próprio.
- Testes: Vitest para a lógica pura; Playwright + `@axe-core/playwright` para o navegador. Teste de componente com `@nuxt/test-utils` só se surgir lógica nova em componente.
- Lint e formatação: `@nuxt/eslint` + Prettier. Tipos: `nuxi typecheck`.
- Saída: `nuxt generate` (HTML estático em `.output/public`), pronto para o Cloudflare Pages.

### Estrutura de pastas

```
frontend/                 app Nuxt, autocontido (package.json próprio)
  app/
    assets/css/main.css   Tailwind + variáveis do shadcn ligadas aos tokens + @font-face
    components/ui/        componentes do shadcn-vue (gerados pela CLI)
    components/layout/    SiteHeader, SiteFooter, Faixa
    components/           Exemplo, FotoExemplo, PrecoDuracao, TextoLegal, WhatsAppIcon
    features/agendamento/ Agendamento.vue, ProximosHorarios.vue, lib/ (lógica pura + testes)
    composables/          useAgora
    data/                 marca, servicos, portfolio, agenda-exemplo
    pages/                index, servicos, portfolio, agendar, sobre, contato, privacidade, termos
    layouts/default.vue
    error.vue             página 404
    app.vue
  public/                 fontes, favicon, _headers (cabeçalhos de segurança do Cloudflare Pages)
  tests/e2e/              Playwright
  nuxt.config.ts, components.json, vitest.config.ts, playwright.config.ts, eslint.config.mjs
supabase/                 (futuro, criado pela CLI do Supabase)
design-system/            tokens.json, tokens.css gerado, brand/, scripts/ (continua na raiz)
docs/
```

Por que `design-system/` fica fora de `frontend/`: a marca e os tokens também servem à demo offline (`brand/demo.html` lê `../tokens.css`) e aos e-mails de lembrete que as Edge Functions vão mandar. O frontend só consome.

Sem npm workspaces na raiz: `frontend/` tem o próprio `package.json` e `package-lock.json`, e o Cloudflare Pages builda a partir de `frontend/`. Os scripts de tokens e contraste viram scripts do `frontend/package.json` apontando para `../design-system`.

### Tokens e tema

- `tokens.json` continua a fonte única; `npm run tokens` continua gerando `design-system/tokens.css`.
- `main.css` importa `tokens.css` e declara as variáveis que o shadcn-vue espera (`--background`, `--foreground`, `--primary`, `--primary-foreground`, `--secondary`, `--muted`, `--accent`, `--destructive`, `--border`, `--input`, `--ring`, `--radius`, `--card`, `--popover` e pares) **apontando para variáveis semânticas** de `tokens.css` (ex.: `--primary: var(--button-primary-bg)`). Nenhum hex em `main.css`.
- `@theme inline` do Tailwind expõe cores, fontes (Young Serif e Jost), raios e escala tipográfica dos tokens como utilitários (`bg-primary`, `font-display`, `text-display-1`…).
- Os nomes semânticos no `tokens.json` hoje seguem o Astryx (`--color-text-primary`). Ficam como estão nesta troca; renomear não traz ganho e mexe no contraste e na demo.
- Os ajustes que hoje estão no tema Astryx (`src/theme/rachel.ts`) migram para as variantes `cva` dos próprios componentes do shadcn-vue: botão primário dourado com borda, secundário com borda, item de menu ativo com traço dourado, horário e dia marcados com borda de 2 px e negrito, selo "Exemplo" âmbar, calendário que encolhe em 320 px.
- Modo escuro: não existe hoje e não entra.

### Componentes (Astryx → shadcn-vue)

| Hoje (Astryx) | Depois |
|---|---|
| Button | Button |
| Card | Card |
| Banner | Alert |
| Badge (selo Exemplo) | Badge com variante `exemplo` |
| Calendar | Calendar (Reka, `@internationalized/date`, locale pt-BR) |
| CheckboxInput | Checkbox + Label |
| RadioList | RadioGroup |
| ToggleButton em grupo (horários, seletor da home) | ToggleGroup `type="single"`, quebrando linha |
| Stepper | Stepper |
| Skeleton | Skeleton |
| TextInput | Input + Label + mensagem de erro (componente Field do shadcn-vue se a CLI tiver) |
| List / Item | `ul`/`li` semânticos com Tailwind (ou Item do shadcn-vue se a CLI tiver) |
| TopNav + MobileNav | `nav` com NuxtLink + Sheet no celular |
| Heading / Text / Link | `h1`–`h3`, `p`, NuxtLink com classes de token |
| HStack / VStack / Grid | utilitários `flex`/`grid` do Tailwind |

### Regras novas no CLAUDE.md

Substituem a seção "Stack de UI" e o bloco ASTRYX:

- Componentes de interface: só shadcn-vue, adicionados pela CLI. Antes de usar um componente, ler a doc dele no shadcn-vue; não inventar props.
- Tailwind estiliza tudo, mas só com utilitários ligados a tokens. Sem valor solto.
- Variações visuais de um componente ficam nas variantes `cva` do arquivo dele em `components/ui/`, não espalhadas nas páginas.
- Sem outras bibliotecas de componentes.
- As seções "Tokens e tema", "Processo" e "Skills" continuam, com a menção a `astryx` trocada.
- O bloco `<!-- ASTRYX:START -->` sai do CLAUDE.md e do AGENTS.md (`npx astryx init --remove-agents` antes de desinstalar).

### Testes como contrato

- Os testes de unidade de `agenda.ts`, `parametros.ts` e `validacao.ts` migram sem mudar as asserções. `parametros.ts` recebe `{get(nome)}`; no Nuxt passa um adaptador sobre `useRoute().query`.
- O `tests/e2e/site.spec.ts` atual é o contrato da troca: ele busca por papel e rótulo, então deve passar no site novo com mudanças mínimas (porta do servidor, comando de build). Cada mudança no spec é justificada no commit.
- O servidor dos e2e serve o resultado de `nuxt generate` (mesmo HTML que vai para produção).

### Segurança e LGPD

- Cabeçalhos de segurança (CSP, HSTS, nosniff, Referrer-Policy, Permissions-Policy, frame-ancestors) passam do `vercel.json` para `frontend/public/_headers`. A CSP mantém `script-src 'self' 'unsafe-inline'` porque o Nuxt gera script inline de hidratação; registrar como pendência trocar por hash quando houver backend.
- O fluxo de agendamento continua sem guardar nada: nem `localStorage`, nem dado pessoal na URL.
- Antes de fechar: skills `lgpd` (formulário), `frontend-security` e `review-security` no diff.

### Git

- Branch `feat/nuxt-shadcn-vue`, a partir de `feat/ci-cd` (que já tem as correções visuais e a auditoria de dependências, ainda não publicadas).
- O job de deploy na Vercel do `ci.yml` sai nesta troca (a hospedagem mudou); o job `verificar` passa a rodar em `frontend/`. O deploy no Cloudflare Pages entra na Etapa 4.
- Commits pequenos em Conventional Commits, em português no imperativo. PR com Resumo, O que mudou, Como testar, Capturas.
- Removidos no fim: `src/`, `next.config.ts`, `vercel.json`, `.vercelignore`, `postcss.config.mjs`, `tsconfig.json` e configs da raiz que migram para `frontend/`, dependências Astryx/React/Next, pastas `.next/`, `out/`, `.vercel/`.

### Processo

- superpowers: este design → plano (writing-plans) → execução com TDD → revisão de código antes do PR.
- ponytail: menor mudança que resolve; justificar cada dependência nova.
- impeccable: crítica e polimento das telas depois de prontas, comparando com o site atual.
- design-system: ligação tokens → variáveis do shadcn.
- Decisões visuais que surgirem: exemplo pequeno no navegador para o dono escolher.
- documentador: atualiza a documentação do projeto e escreve no `O-QUE-FOI-FEITO.md` ao fim de cada etapa do plano.

## Decisões tomadas depois da revisão do documento (chamadas minhas, para o dono conferir)

1. **Horários e seletor de serviço da home:** usam botões `Toggle` do shadcn-vue soltos dentro de um grupo (`role="group"` com rótulo), com `aria-pressed`, e não o `ToggleGroup`. O motivo é que o ToggleGroup de seleção única vira um grupo de rádio e deixa a cliente desmarcar o horário escolhido. É o mesmo motivo que já levou o site atual a usar botões soltos: o grupo de rádio na horizontal quebrava palavras em 320 px. O e2e continua procurando por `button` com `aria-pressed`.
2. **O e2e é o contrato do comportamento, não das classes.** Os seletores que dependem do Astryx (`.astryx-calendar`, `.astryx-calendar-day`) passam a buscar por papel e rótulo: a grade do calendário e os botões de dia. Nenhuma asserção de comportamento muda. Cada seletor trocado fica explicado no commit.
3. **Quais tokens os componentes gerados usam.** Cor, fonte, tamanho de texto, raio e sombra vêm só dos tokens, e o `@theme inline` sobrescreve os temas `--color-*`, `--font-*`, `--text-*`, `--radius-*` e `--shadow-*` do Tailwind com os valores do `tokens.css`. Espaçamento e tamanho podem usar a escala padrão do Tailwind (`h-9`, `px-4`), porque ela tem o mesmo passo de 0,25rem da escala `--spacing-*` dos tokens. Valores arbitrários (`[...]`) continuam proibidos. Os nomes de `tokens.css` que coincidem com os do Tailwind, como `--radius-*` e `--shadow-*`, são ligados de propósito no `@theme`, e não por acidente.
4. **Os e2e rodam com a CSP ligada.** Um servidor estático mínimo em Node, sem dependência nova, serve o `.output/public` e aplica os cabeçalhos lidos de `public/_headers`. Ele fica em `frontend/tests/e2e/servidor.mjs`, com um teste pequeno. Assim, uma CSP que quebre a hidratação aparece no teste, e não só em produção.
5. **Caminho até a `main`.** A `feat/ci-cd` não foi publicada e não tem PR aberto. Não existe deploy rodando. Esta troca sai num PR único para a `main`, com as correções visuais, a auditoria de dependências e a troca. O job de deploy na Vercel sai no mesmo PR. A Etapa 4 volta depois, numa branch nova, com o deploy no Cloudflare Pages.

## Deixado para quem constrói

- Ordem exata dos commits e divisão das tarefas (o plano define).
- Se o Field e o Item do shadcn-vue existirem na CLI atual, usar; se não, `Label`/`Input` e `ul`/`li`.
- Como servir o `nuxt generate` nos e2e (ex.: `npx serve` ou `nuxi preview`), desde que seja o HTML estático.
- Forma de importar `tokens.css` de fora de `frontend/` (import relativo no CSS ou cópia gerada), desde que a fonte continue única.

## Pendências registradas (fora desta troca)

- Etapa 4: proteção da `main`, deploy no Cloudflare Pages após o CI, preview por PR.
- Backup do Supabase (plano gratuito não tem).
- SMTP próprio para o código por e-mail.
- Capturas em `docs/capturas/` estão com a paleta antiga: refazer depois da troca.
- Logo oficial ainda não chegou.
