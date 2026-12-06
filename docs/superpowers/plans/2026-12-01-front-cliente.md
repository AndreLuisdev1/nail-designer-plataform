# Front da cliente ligado ao Supabase — plano de implementação

**Status em 06/12/2026:** executado e publicado; os passos ficaram sem marcar. Este arquivo é o registro do que foi decidido. Arquivos citados abaixo que não existem mais: `features/agendamento/lib/expediente.ts`, `composables/useExpediente.ts`, `composables/useAgora.ts`, `data/servicos.ts` e `data/agenda-exemplo.ts` (a leitura do expediente virou leitura das faixas de atendimento, e os serviços vêm do banco). O estado atual está em `DESIGN.md` e em `docs/product/MODELAGEM-BANCO.md`.

> **Para quem for executar:** SUB-SKILL OBRIGATÓRIA: `superpowers:subagent-driven-development` (recomendada) ou `superpowers:executing-plans`. Os passos usam caixas `- [ ]` para acompanhar.

**Objetivo:** a cliente escolhe serviço e horário reais, cria conta (ou entra) com e-mail e senha dentro do agendamento, confirma, e depois vê e gerencia seus dados em `/meus-agendamentos`; o banco é protegido por backup gratuito.

**Arquitetura:** o navegador fala direto com o Supabase (`@supabase/supabase-js`, sessão só na memória). Serviços, expediente e horários são lidos em tempo de execução (nada vem do build). As funções do banco já prontas (`horarios_disponiveis`, `criar_agendamento`, `aceitar_termos_vigentes`, `atualizar_meus_dados`, `definir_consentimento_promocoes`, `exportar_meus_dados`) e as views (`meus_agendamentos`) são a API. A exclusão de conta é uma Edge Function (`service_role` só no servidor).

**Tecnologias:** Nuxt 4, Vue 3, shadcn-vue, Tailwind v4, `@supabase/supabase-js` (única dependência nova), vitest, Playwright, Supabase CLI local (Docker), GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-01-front-cliente-design.md` (leia antes: ela explica o porquê de cada decisão). Banco: `docs/product/MODELAGEM-BANCO.md` e `supabase/migrations/`.

## Como as tarefas se organizam em PRs

Branch de integração: `feat/front-cliente` (já existe, com a spec). Cada fatia sai de uma branch própria e abre PR **para `feat/front-cliente`**, não para a `main`:

| Fatia | Branch | Tarefas |
|---|---|---|
| 1. Fundação e leitura | `feat/front-cliente-leitura` | 1 a 5 |
| 2. Conta e agendar | `feat/front-cliente-conta` | 6 a 9 |
| 3. Meus agendamentos | `feat/front-cliente-area` | 10 a 12 |
| 4. Backup e fechamento | `feat/front-cliente-backup` | 13 a 15 |

O PR final para a `main` e o projeto Supabase real (fatia 5 da spec) **não fazem parte deste plano**: são feitos com o dono, seguindo o roteiro da tarefa 14.

## Restrições globais

- **Custo R$ 0.** Só planos gratuitos. Nada que peça cartão, domínio ou plano pago.
- **Uma dependência nova:** `@supabase/supabase-js`. Qualquer outra precisa de justificativa por escrito.
- **Cliente Supabase único**, criado com `auth: {persistSession: false, detectSessionInUrl: false, autoRefreshToken: true}`.
- **Nenhum dado pessoal em `localStorage`, `sessionStorage`, cookie ou URL.** Só a chave pública (`anon`) vai ao navegador; `service_role` nunca sai de `supabase/functions/`.
- **O build (`nuxt generate`) não pode depender das variáveis do Supabase:** o deploy de PR roda sem elas. Todo acesso ao banco acontece só no navegador (`onMounted`), e sem URL configurada a tela mostra o estado de erro, não quebra.
- **Senha:** mínimo 8, máximo 72 caracteres. **E-mail** sempre `trim()` + minúsculas antes de ir ao Auth.
- Erro de login: sempre "E-mail ou senha incorretos." Cadastro com e-mail já usado: "Este e-mail já tem conta. Entre na aba “Já tenho conta”."
- Datas `AAAA-MM-DD` e horas `HH:MM` em `America/Sao_Paulo`; o banco já devolve nesse fuso. Instantes (`inicio`, `fim`) chegam em ISO UTC e são exibidos em `America/Sao_Paulo` com `Intl`.
- Interface (`CLAUDE.md`): componentes só do shadcn-vue, adicionados pela CLI (`npx shadcn-vue@latest add <nome>`; ler a doc antes; depois conferir que o `@import` do Google Fonts não voltou ao `main.css`); Tailwind só com tokens, sem valores soltos nem `[...]`; animação só pelos utilitários existentes (`entrada`, `toque`, `transicao-controle`); `npm run check:tokens` verde. Textos em português do Brasil, sem jargão.
- Ações do GitHub fixadas por SHA, como em `.github/workflows/ci.yml`.
- Cada tarefa termina com `npm run lint`, `npm run typecheck`, `npm test` verdes (em `frontend/`).
- Commits em português, com a linha `Co-Authored-By` que a sessão indicar.

## Foco da revisão

Entradas e condições que a spec implica e nenhuma tarefa exercita por si só; cada linha tem o teste na tarefa dona:

1. **Duas clientes disputam o mesmo horário** → a segunda vê "Esse horário acabou de ser ocupado", a lista é recarregada e ela volta à escolha de horário (tarefa 8).
2. **Supabase fora do ar ou sem internet** → serviços, horários e confirmação mostram erro com "Tentar de novo"; nunca esqueleto eterno nem tela em branco (tarefas 3, 4, 8).
3. **Duplo clique em "Confirmar"** e **limite de 3 horários futuros** → um único agendamento; o limite vira mensagem clara (tarefa 8).
4. **E-mail com maiúsculas e espaços, senha curta, e-mail repetido** → normalização antes de enviar e mensagens corretas (tarefas 6 e 7).
5. **Sessão expirada, ou computador compartilhado** → `NAO_AUTENTICADA` leva ao login com mensagem; "Sair" limpa a sessão e os campos do agendamento (tarefas 7 e 10).

---

### Task 1: Auth local sem confirmação de e-mail e prova do cadastro por senha

**Arquivos:**
- Modificar: `supabase/config.jsonc` (`auth.email.enable_confirmations` → `false`; `auth.minimum_password_length` → `8`; `auth.rate_limit.sign_in_sign_ups` → `200`, só para o local)
- Criar: `supabase/tests/auth/cadastro-senha.mjs`
- Modificar: `frontend/package.json` (script `db:cadastro`)

**Interfaces:**
- Produz: o script `npm run db:cadastro` (precisa do stack com `kong`, `postgrest` e `auth` no ar e do banco com seed: `npm run db:reset`). Lê `API_URL` e `ANON_KEY` de `npx supabase --workdir .. status -o env` (conferir os nomes das chaves na saída da CLI 3.4).

- [ ] **Passo 1: Escrever o script de prova**, em Node puro (`fetch`, sem dependências), com estes casos, cada um com `assert` e mensagem clara:
  1. `POST /auth/v1/signup` com e-mail novo, senha de 8+ caracteres e `data: {nome, celular: '11912345678', aceite_termos: true}` devolve `access_token` **na hora** e `user.email_confirmed_at` preenchido.
  2. Com esse token, `POST /rest/v1/rpc/horarios_disponiveis` (serviço `gel` do seed, achado via `GET /rest/v1/servicos?slug=eq.gel`) devolve horários, e `POST /rest/v1/rpc/criar_agendamento` com o primeiro deles devolve 200 e `status: 'confirmado'`.
  3. Novo `signup` com o mesmo e-mail devolve 422 com `error_code: 'user_already_exists'`.
  4. `signup` com senha de 7 caracteres devolve 422 com `error_code: 'weak_password'`.
  5. `POST /auth/v1/token?grant_type=password` com senha errada devolve 400 com `error_code: 'invalid_credentials'`.
- [ ] **Passo 2: Rodar e ver falhar.** `npm run db:start -- -x storage-api,imgproxy,mailpit,studio,postgres-meta,logflare,vector,supavisor,edge-runtime`, `npm run db:reset`, `npm run db:cadastro`. Esperado: falha no caso 1 (`enable_confirmations` ainda `true`).
- [ ] **Passo 3: Ajustar `config.jsonc`** como acima e reiniciar o stack (`supabase stop` e `db:start`). Se algum código de erro real diferir do esperado nos casos 3 a 5, **não adivinhe**: registre o código real na saída do script e na spec (seção de riscos) e ajuste a tabela de mensagens da tarefa 6.
- [ ] **Passo 4: Rodar e ver passar** (os 5 casos).
- [ ] **Passo 5: Commit.** `git add supabase frontend/package.json && git commit -m "feat(auth): cadastro por senha sem confirmação de e-mail, com prova"`

---

### Task 2: Cliente Supabase, variáveis de ambiente e CSP

**Arquivos:**
- Modificar: `frontend/package.json` (dependência `@supabase/supabase-js`; script `generate` → `nuxt generate && node scripts/aplicar-csp.mjs`; script `db:env` → `node scripts/db-env.mjs`)
- Modificar: `frontend/nuxt.config.ts` (`runtimeConfig.public.supabaseUrl` e `supabaseAnonKey`, ambos `''` por padrão)
- Criar: `frontend/app/composables/useSupabase.ts`
- Criar: `frontend/.env.example`, `frontend/scripts/db-env.mjs`, `frontend/scripts/aplicar-csp.mjs`
- Modificar: `frontend/public/_headers`, `frontend/tests/e2e/servidor.mjs`, `frontend/tests/e2e/servidor.test.ts`
- Teste: `frontend/tests/csp.test.ts`

**Interfaces:**
- Produz: `useSupabase(): SupabaseClient` (singleton preguiçoso, só no navegador; lança erro claro se a URL estiver vazia).
- Produz: `aplicarCsp(texto: string, urlSupabase: string): string` (exportada de `aplicar-csp.mjs`).
- Produz: `npm run db:env` escreve `frontend/.env` com `NUXT_PUBLIC_SUPABASE_URL` e `NUXT_PUBLIC_SUPABASE_ANON_KEY` do stack local.

- [ ] **Passo 1: Escrever `tests/csp.test.ts`** (falhando), com estas asserções:
  - `aplicarCsp(h, 'https://abc.supabase.co')` troca o marcador `__SUPABASE_ORIGEM__` por `https://abc.supabase.co` em `connect-src`.
  - Com URL `''`, o marcador some e `connect-src` fica só `'self'`.
  - `aplicarCsp(h, 'http://127.0.0.1:54321')` aceita (ambiente local).
  - `aplicarCsp(h, 'http://exemplo.com')` e `aplicarCsp(h, 'javascript:alert(1)')` lançam erro (só `https`, ou `http` em `127.0.0.1`/`localhost`).
  - Só a origem entra: `aplicarCsp(h, 'https://abc.supabase.co/rest/v1?x=1')` usa `https://abc.supabase.co`.
- [ ] **Passo 2: Rodar e ver falhar.** `npx vitest run tests/csp.test.ts`.
- [ ] **Passo 3: Implementar `aplicarCsp` e o script.** O script lê `.output/public/_headers`, aplica com `process.env.NUXT_PUBLIC_SUPABASE_URL ?? ''` e regrava. `_headers` (fonte) passa a ter `connect-src 'self' __SUPABASE_ORIGEM__`.
- [ ] **Passo 4: Ajustar o servidor dos e2e.** `servidor.mjs` (modo linha de comando) passa a ler os cabeçalhos de `<pasta>/_headers` (o já substituído), não de `public/_headers`; `servidor.test.ts` aponta para o arquivo que o teste cria na pasta temporária e confere que `connect-src` não contém o marcador. Mantém o teste de que `frame-ancestors 'none'` existe na fonte.
- [ ] **Passo 5: `useSupabase.ts` e `nuxt.config.ts`.** `createClient(url, anonKey, {auth: {persistSession: false, detectSessionInUrl: false, autoRefreshToken: true}})`.
- [ ] **Passo 6: `db-env.mjs` e `.env.example`** (com os valores locais públicos de exemplo e comentário de que a chave `anon` é pública por projeto). Rodar `npm run db:env` com o stack no ar e conferir que `frontend/.env` existe (ele é ignorado pelo git).
- [ ] **Passo 7: Verificar.** `npm test`, `npm run generate` e conferir em `.output/public/_headers` que a origem entrou e que o marcador não aparece.
- [ ] **Passo 8: Commit.**

---

### Task 3: Serviços lidos do banco e e2e com o banco local

**Arquivos:**
- Criar: `frontend/app/features/agendamento/lib/servicos.ts`, `frontend/app/composables/useServicos.ts`
- Modificar: `frontend/app/pages/index.vue`, `frontend/app/pages/servicos.vue`, `frontend/app/features/agendamento/ProximosHorarios.vue` (só o seletor de serviço), `frontend/app/features/agendamento/Agendamento.vue` (só a etapa 0), `frontend/playwright.config.ts`, `.github/workflows/ci.yml`, `frontend/tests/README.md`
- Teste: `frontend/app/features/agendamento/lib/servicos.test.ts`

**Interfaces:**
- Produz: `type Servico = {id: string; slug: string; nome: string; nomeCurto: string; descricao: string; duracaoMin: number; preco: number; categoria: string}` (`id` é o uuid do banco; `preco` em centavos).
- Produz: `type LinhaServico = {id: string; slug: string; nome: string; nome_curto: string; descricao: string; duracao_min: number; preco_centavos: number; categorias_servico: {nome: string} | null}`.
- Produz: `mapearServico(l: LinhaServico): Servico`, `buscarPorSlug(lista: Servico[], slug: string | null | undefined): Servico | undefined`.
- Produz: `useServicos(): {servicos: Ref<Servico[] | null>; erro: Ref<boolean>; carregar(): Promise<void>}` (estado compartilhado via `useState`, carrega no `onMounted` uma vez por visita; `null` = ainda carregando).
- **Identidade do serviço no assistente:** o `servicoId` do `Agendamento.vue` e o `servicoId` do seletor de `ProximosHorarios.vue` guardam o **slug** (`Servico.slug`), e o serviço escolhido é achado com `buscarPorSlug`. O uuid (`Servico.id`) só é usado nas chamadas ao banco (`useHorarios` na tarefa 4, `criar_agendamento` na tarefa 8). Assim `?servico=gel` e o `lerParametros` ainda estático continuam valendo até a tarefa 4.

- [ ] **Passo 1: Testes de `servicos.test.ts` (falhando):** `mapearServico` converte `nome_curto`→`nomeCurto`, `duracao_min`→`duracaoMin`, `preco_centavos`→`preco` e `categorias_servico.nome`→`categoria`; categoria ausente vira `''`. `buscarPorSlug` acha `'gel'`, devolve `undefined` para `'nao-existe'`, `null` e `undefined`.
- [ ] **Passo 2: Implementar `servicos.ts`** e **`useServicos`**: `supabase.from('servicos').select('id,slug,nome,nome_curto,descricao,duracao_min,preco_centavos,categorias_servico(nome)').eq('ativo', true).order('ordem')`. Erro de rede ou de resposta: `erro = true`, `servicos` continua `null`.
- [ ] **Passo 3: Trocar o consumo estático** (`data/servicos.ts`) por `useServicos()` em `index.vue`, `servicos.vue`, no seletor de `ProximosHorarios.vue` e na etapa 0 de `Agendamento.vue`: enquanto `null`, `Skeleton`; com `erro`, `Alert` com botão "Tentar de novo" que chama `carregar()`. Onde se usava `s.id` como slug (links `?servico=`), usar `s.slug`; para o banco, `s.id` (uuid). `data/servicos.ts` ainda existe (sai na tarefa 5) mas não é mais importado por estes arquivos.
- [ ] **Passo 4: e2e contra o banco local.** `playwright.config.ts`: `workers: 1` (os agendamentos reais consomem horários, então os testes não podem disputá-los em paralelo) e carregar `frontend/.env` com `process.loadEnvFile?.('.env')` no topo; o `webServer` continua gerando o site (agora com as variáveis do `.env`). Ajustar `tests/e2e/site.spec.ts` para o que mudou na etapa 0 (esqueleto antes dos serviços). Teste novo em `tests/e2e/leitura.spec.ts`: com a rota `**/rest/v1/servicos*` abortada (`route.abort()`), a página `/servicos` mostra "Tentar de novo" e, depois de liberar a rota e clicar, mostra os serviços.
- [ ] **Passo 5: CI.** No job `verificar`, antes do `test:e2e`: subir o stack (`npm run db:start -- -x storage-api,imgproxy,mailpit,studio,postgres-meta,logflare,vector,supavisor,edge-runtime`), `npm run db:reset`, `npm run db:env`, `npm run db:cadastro`. Documentar em `tests/README.md` como rodar os e2e localmente (Docker ligado, `db:start`, `db:reset`, `db:env`, `test:e2e`).
- [ ] **Passo 6: Verificar** `npm test`, `npm run lint`, `npm run typecheck`, e `npm run test:e2e` com o stack local. Ajustar os e2e existentes que usavam serviços fixos (o seed tem os mesmos 6 serviços e preços).
- [ ] **Passo 7: Commit.**

---

### Task 4: Horários lidos do banco

**Arquivos:**
- Criar: `frontend/app/features/agendamento/lib/horarios.ts`, `frontend/app/composables/useHorarios.ts`
- Modificar: `frontend/app/features/agendamento/lib/parametros.ts`, `frontend/app/features/agendamento/Agendamento.vue` (etapa 1), `frontend/app/features/agendamento/ProximosHorarios.vue`, `frontend/app/pages/agendar.vue`
- Teste: `frontend/app/features/agendamento/lib/horarios.test.ts`, `frontend/app/features/agendamento/lib/parametros.test.ts`

**Interfaces:**
- Produz: `type Horario = {data: string; hora: string; inicio: string}`.
- Produz: `agruparPorDia(h: Horario[]): Map<string, string[]>` (dias em ordem cronológica, horas em ordem).
- Produz: `useHorarios(servicoId: Ref<string | null>): {horarios: Ref<Horario[] | null>; erro: Ref<boolean>; recarregar(): Promise<void>}`. Chama `rpc('horarios_disponiveis', {p_servico_id})` sem `p_de`/`p_ate`. Respostas fora de ordem são descartadas (vale a da última chamada).
- Produz: `type Pedido = {slug: string | null; data: string | null; hora: string | null}` e `resolverInicial(p: Pedido, servicos: Servico[], horarios: Horario[] | null): Inicial` (mantém `Inicial = {passo, servicoId, data, hora}`; `Inicial.servicoId` continua sendo o **slug**). Os horários só podem ser buscados depois de achar o serviço pelo slug: primeiro `useServicos`, depois `useHorarios(servico.id)`.

- [ ] **Passo 1: Testes de `horarios.test.ts`:** `agruparPorDia` agrupa e ordena; lista vazia devolve mapa vazio; `data` vem como `'2026-12-02'` e não sofre deslocamento de fuso.
- [ ] **Passo 2: Testes de `parametros.test.ts` para `resolverInicial`:** slug inexistente → `{passo: 0, servicoId: '', data: null, hora: ''}`; slug válido sem data → passo 1; data sem horário livre → passo 1 sem data; data e hora livres → passo 2 com os dois; hora que não está livre → passo 1 com a data; todos os valores vindos da URL com lixo (`'<script>'`, texto longo) são ignorados.
- [ ] **Passo 3: Rodar e ver falhar.**
- [ ] **Passo 4: Implementar** `horarios.ts`, `useHorarios.ts` e `resolverInicial` (substitui `lerParametros`). `agendar.vue` lê os três parâmetros da URL como texto e entrega o `Pedido`; o assistente espera serviços e horários carregarem antes de fixar o passo inicial (esqueleto até lá; com erro, `Alert` com "Tentar de novo").
- [ ] **Passo 5: Etapa 1 do assistente.** O calendário usa o primeiro e o último dia de `agruparPorDia(horarios)` como limites, desativa dias sem horário, abre no primeiro dia com vaga; escolher outro serviço rebusca e desmarca a hora. Sem horário nenhum: texto "Não há horários livres agora. Fale com a Rachel." com link do WhatsApp.
- [ ] **Passo 6: `ProximosHorarios.vue`:** os próximos 4 dias com horário (4 horários por dia, como hoje), links com `?servico=<slug>&data=&hora=`.
- [ ] **Passo 7: e2e** (`leitura.spec.ts`): com `**/rpc/horarios_disponiveis` abortada, a etapa de horários mostra "Tentar de novo"; ao recarregar um link `/agendar?servico=gel&data=<dia aberto>&hora=<horário real>` o assistente abre no passo 3 (índice 2).
- [ ] **Passo 8: Verificar e commit.**

---

### Task 5: Expediente do banco e remoção do que era de exemplo

**Arquivos:**
- Criar: `frontend/app/features/agendamento/lib/expediente.ts`, `frontend/app/composables/useExpediente.ts`
- Modificar: `frontend/app/pages/contato.vue`, `frontend/app/features/agendamento/Agendamento.vue` (campo e estado de cupom; `confirmar` fica como está até a tarefa 8), `frontend/app/features/agendamento/lib/agenda.ts`, `frontend/app/composables/useAgora.ts` (e `agendar.vue`, se `agora` ficar sem uso), `frontend/app/pages/index.vue`, `frontend/app/pages/servicos.vue`
- Excluir: `frontend/app/data/servicos.ts`, `frontend/app/data/agenda-exemplo.ts`
- Teste: `frontend/app/features/agendamento/lib/expediente.test.ts` (e remover os testes de `horariosLivres`, `proximosDias`, `aplicarCupom` junto com as funções)

**Interfaces:**
- Produz: `type LinhaExpediente = {dia_semana: number; hora_inicio: string; hora_fim: string}`; `faixasPorDia(l: LinhaExpediente[]): Record<number, {inicio: string; fim: string}[]>` (horas viram `HH:MM`, faixas em ordem).
- Produz: `useExpediente(): {expediente: Ref<LinhaExpediente[] | null>; erro: Ref<boolean>; carregar(): Promise<void>}`.

- [ ] **Passo 1: Testes de `expediente.test.ts`:** `'09:00:00'` vira `'09:00'`; duas faixas no mesmo dia saem em ordem; dia sem linha não aparece (a página mostra "Fechado").
- [ ] **Passo 2: Implementar** e ligar `contato.vue` (esqueleto enquanto carrega, erro com "Tentar de novo", sem o selo "Exemplo" no card de horários).
- [ ] **Passo 3: Remover o mock:** apagar `horariosLivres`, `proximosDias`, `aplicarCupom`, os tipos `Janela`, `Expediente`, `Reserva`, `Cupom` e `agoraEmSaoPaulo`/`useAgora` **se ninguém mais os usar** (conferir com `Grep`; `formatarPreco`, `formatarDuracao`, `formatarData`, `formatarDataLonga`, `paraMinutos`/`paraHora` ficam se tiverem uso), o bloco de cupom do passo "Seus dados" (inclusive `cupomTexto`, `cupom`, `aplicar`; `valorFinal` passa a ser o preço do serviço), os dois arquivos de `data/`, e os selos "Exemplo" ligados a serviços e horários (`index.vue`, `servicos.vue`, `ProximosHorarios.vue`, etapa 1 do assistente). **Ficam:** selos de portfólio, fotos, e-mail e Instagram da marca, o selo "Demonstração" em `agendar.vue` e o aviso do rodapé (saem na tarefa 9).
- [ ] **Passo 4: Conferir que nada sobrou:** `Grep` por `agenda-exemplo`, `data/servicos`, `aplicarCupom`, `reservasDeExemplo`, `BEMVINDA10` em `frontend/` sem resultados.
- [ ] **Passo 5: Verificar** (`npm test`, `lint`, `typecheck`, `test:e2e`, `check:tokens`) e **abrir o PR da fatia 1 para `feat/front-cliente`**; esperar o `verificar` verde.

---

### Task 6: Mensagens de erro, validação e sessão

**Arquivos:**
- Criar: `frontend/app/features/agendamento/lib/erros.ts`, `frontend/app/composables/useSessao.ts`
- Modificar: `frontend/app/features/agendamento/lib/validacao.ts`
- Teste: `frontend/app/features/agendamento/lib/erros.test.ts`, `frontend/app/features/agendamento/lib/validacao.test.ts`

**Interfaces:**
- Produz: `traduzirErro(e: unknown): {codigo: string; mensagem: string}`. Reconhece erro do Auth (`code`/`error_code`: `invalid_credentials`, `user_already_exists`, `weak_password`, `over_request_rate_limit`, e status 429), erro das funções do banco (`message` igual a `NAO_AUTENTICADA`, `DADOS_INCOMPLETOS`, `ACEITE_PENDENTE`, `SERVICO_INDISPONIVEL`, `LIMITE_AGENDAMENTOS`, `HORARIO_INDISPONIVEL`, `NOME_INVALIDO`, `CELULAR_INVALIDO`) e falha de rede (`TypeError`, "Failed to fetch"). Desconhecido: usa `details` do banco se houver, senão "Algo deu errado. Tente de novo."
- Produz: `normalizarEmail(s: string): string` (`trim` + minúsculas).
- Produz (sem mudar `Dados` nem `validarDados`, para o formulário atual continuar funcionando até a tarefa 7): `validarSenha(s: string): string | undefined` (mensagem se fora de 8 a 72 caracteres) e `validarEntrada(d: {email: string; senha: string}): Partial<Record<'email' | 'senha', string>>` (e-mail válido, senha preenchida). O formulário novo (tarefa 7) combina `validarDados` e `validarSenha`.
- Produz: `useSessao(): {usuario: Ref<{email: string} | null>; cadastrar(d: Dados & {senha: string}, promocoes: boolean): Promise<void>; entrar(email: string, senha: string): Promise<void>; sair(): Promise<void>}`. `cadastrar` chama `auth.signUp` com `options.data = {nome, celular, aceite_termos: true, aceite_promocoes}`; se não vier sessão, lança erro "Cadastro indisponível no momento." (sinal de confirmação ligada). `entrar` chama `signInWithPassword` e depois `rpc('aceitar_termos_vigentes')`. `usuario` acompanha `onAuthStateChange`.

- [ ] **Passo 1: Testes de `erros.test.ts`:** uma asserção por código acima, com a mensagem em português exata (as do bloco "Restrições globais" para login e e-mail repetido; `HORARIO_INDISPONIVEL` → "Esse horário acabou de ser ocupado. Escolha outro."; `LIMITE_AGENDAMENTOS` → "Você já tem o máximo de horários futuros. Fale com a Rachel para marcar mais."; `NAO_AUTENTICADA` → "Sua sessão expirou. Entre de novo."; rede → "Sem conexão com o servidor. Verifique a internet e tente de novo."; `DADOS_INCOMPLETOS` → "Faltam seu nome ou celular. Complete em “Meus dados”."), mais o caso desconhecido com e sem `details`.
- [ ] **Passo 2: Testes de `validacao.test.ts`:** `validarSenha` recusa 7 e 73 caracteres e aceita 8 e 72; `normalizarEmail('  Ana@Exemplo.COM ')` → `'ana@exemplo.com'`; `validarEntrada` recusa e-mail inválido e senha vazia.
- [ ] **Passo 3: Rodar e ver falhar; implementar `erros.ts`, as mudanças de `validacao.ts` e `useSessao.ts`; rodar e ver passar.** (`useSessao` não tem teste unitário: é coberto pelos e2e das tarefas 7 e 8.)
- [ ] **Passo 4: Commit.**

---

### Task 7: Etapa "Seus dados" com cadastro e entrada

**Arquivos:**
- Criar: `frontend/app/features/conta/FormularioConta.vue`
- Adicionar pela CLI: `tabs` (`npx shadcn-vue@latest add tabs`; conferir `main.css` depois)
- Modificar: `frontend/app/features/agendamento/Agendamento.vue` (etapa 2 e `avancar`)
- Teste: `frontend/tests/e2e/conta.spec.ts` (novo)

**Interfaces:**
- Consome: `useSessao`, `traduzirErro`, `validarDados`, `validarEntrada`, `normalizarEmail` (tarefa 6).
- Produz: `<FormularioConta />` com `emits: {entrou: []}`; duas abas, "Primeira vez" (nome, e-mail, celular, senha, aceite dos termos obrigatório, promoções opcional e desmarcada) e "Já tenho conta" (e-mail e senha); link "Esqueci minha senha" que abre o WhatsApp da Rachel (`linkWhatsApp` de `data/marca`) com texto pronto; com sessão aberta mostra "Você entrou como {email}" e o botão "Sair e usar outra conta". O botão de envio do formulário fica dentro do componente.
- Em `Agendamento.vue`: na etapa 2, o botão "Continuar" some enquanto não há sessão (quem avança é o formulário via `@entrou`); com sessão, "Continuar" aparece. `sair()` também limpa os campos do agendamento (`recomecar`-like para dados pessoais, mantendo serviço e horário).

- [ ] **Passo 1: Escrever os e2e (falhando)** em `conta.spec.ts`, usando um helper `emailNovo()` (`teste+<timestamp>-<aleatório>@exemplo.com`): (a) cadastro novo avança para a revisão; (b) segunda vez com o mesmo e-mail, na aba "Primeira vez", mostra a mensagem de e-mail já cadastrado e a aba "Já tenho conta" entra com a senha certa; (c) senha errada mostra "E-mail ou senha incorretos."; (d) e-mail digitado como ` ANA@Exemplo.com ` entra igual a `ana@exemplo.com`; (e) recarregar a página volta ao passo 1 e pede e-mail e senha de novo, e `localStorage` e `sessionStorage` estão vazios e não há cookie do Supabase; (f) com `**/auth/v1/**` abortada, aparece a mensagem de falta de conexão.
- [ ] **Passo 2: Rodar e ver falhar.**
- [ ] **Passo 3: Implementar `FormularioConta.vue`** (usa `Field`, `Input`, `Checkbox`, `Button`, `Alert` existentes e `tabs`; `type="password"` com `autocomplete="new-password"` no cadastro e `"current-password"` na entrada; erros por campo com `FieldError` e o foco no primeiro inválido, como o formulário atual; erro de servidor em `Alert` `role="alert"`) e ligar na etapa 2. Reaproveitar o que o formulário atual já faz (textos de ajuda, limites de tamanho dos campos).
- [ ] **Passo 4: Rodar os e2e novos** (passar) e **os antigos** (ajustar os que atravessavam a etapa de dados: usar um helper `cadastrarNaEtapa(page)` em `tests/e2e/ajudantes.ts`).
- [ ] **Passo 5: Commit.**

---

### Task 8: Confirmar de verdade e tela "Pronto"

**Arquivos:**
- Modificar: `frontend/app/features/agendamento/Agendamento.vue` (`confirmar`, tela de conclusão, etapa de revisão), `frontend/app/pages/agendar.vue`
- Teste: `frontend/tests/e2e/agendar.spec.ts` (novo)

**Interfaces:**
- Consome: `useSessao`, `useHorarios.recarregar`, `traduzirErro`.
- `confirmar()`: chama `rpc('criar_agendamento', {p_servico_id: servico.id, p_data: data, p_hora: hora})`; `enviando` impede um segundo envio (duplo clique cria um só agendamento). `HORARIO_INDISPONIVEL`: recarrega os horários, volta ao passo "Dia e horário", limpa a hora e mostra a mensagem. `NAO_AUTENTICADA`: volta ao passo "Seus dados" com a mensagem. Demais erros: mensagem no próprio passo, com o botão habilitado de novo.
- Tela "Pronto": serviço, data e hora, endereço, texto "Guarde este horário: não enviamos e-mail de confirmação" e links "Ver meus agendamentos" (`/meus-agendamentos`) e "Voltar ao início". Sai o alerta "Isto é uma demonstração" e o selo "Demonstração" e o texto "Nesta demonstração…" de `agendar.vue`.

- [ ] **Passo 1: e2e (falhando)** em `agendar.spec.ts`: (a) fluxo completo (serviço → horário → cadastro → revisão → confirmar) mostra "Pronto" e, **pela API** (token da sessão de teste), `meus_agendamentos` traz uma linha com o serviço e o horário escolhidos; (b) **disputa**: antes de confirmar, outra conta (criada por `fetch` no helper) reserva o mesmo horário; a confirmação mostra "Esse horário acabou de ser ocupado", volta ao passo de horários e esse horário não aparece mais; (c) duplo clique rápido em "Confirmar" resulta em exatamente 1 agendamento; (d) quarta reserva da mesma conta mostra a mensagem de limite; (e) com `**/rpc/criar_agendamento` abortada, aparece erro de conexão e o botão volta a funcionar.
- [ ] **Passo 2: Rodar e ver falhar; implementar; rodar e ver passar.**
- [ ] **Passo 3: Commit.**

---

### Task 9: Textos legais e rodapé

**Arquivos:**
- Modificar: `frontend/app/components/layout/SiteFooter.vue`, `frontend/app/pages/privacidade.vue`, `frontend/app/pages/termos.vue`
- Teste: `frontend/tests/e2e/agendar.spec.ts` (um caso a mais)

- [ ] **Passo 1: Teste (falhando):** o rodapé de qualquer página não contém "são exemplos" nem "nada do que você preenche é enviado".
- [ ] **Passo 2: Usar a skill `lgpd`** e reescrever `privacidade.vue` e `termos.vue` para o tratamento real: o que se coleta (nome, e-mail, celular, senha guardada só como hash, agendamentos, consentimentos), para quê, base legal, quem opera (Supabase, com o banco na região de São Paulo), retenção (24 meses sem agendar, aviso e anonimização; backups apagados em até 30 dias), direitos da LGPD e onde exercê-los (Meus dados: editar, baixar, excluir), e como falar com a Rachel. Deixar claro que o e-mail não é verificado e que não há e-mail de confirmação. O rodapé passa a dizer o que ainda é exemplo de verdade (fotos, e-mail e Instagram da marca), sem mencionar agenda e serviços. As versões em `configuracoes.versao_termos` e `versao_privacidade` **não mudam** aqui (os textos seguem como rascunho até o dono aprovar a redação final); registrar isso na seção de pendências do `DESIGN.md` na tarefa 14.
- [ ] **Passo 3: Verificar** (`test:e2e`, axe incluído) e **abrir o PR da fatia 2 para `feat/front-cliente`**.

---

### Task 10: `/meus-agendamentos`: entrada e lista

**Arquivos:**
- Criar: `frontend/app/pages/meus-agendamentos.vue`, `frontend/app/features/conta/MeusAgendamentos.vue`, `frontend/app/features/conta/lib/agendamentos.ts`
- Modificar: `frontend/app/components/layout/SiteHeader.vue` (link "Meus agendamentos" no menu e na navegação)
- Teste: `frontend/app/features/conta/lib/agendamentos.test.ts`, `frontend/tests/e2e/area.spec.ts` (novo)

**Interfaces:**
- Produz: `type LinhaAgendamento = {id: string; servico_nome: string; inicio: string; fim: string; status: string; valor_final_centavos: number}`; `type MeuAgendamento = {id: string; servico: string; inicio: string; fim: string; status: string; valorFinal: number}`; `mapearAgendamento(l: LinhaAgendamento): MeuAgendamento`; `separar(lista: MeuAgendamento[], agoraISO: string): {futuros: MeuAgendamento[]; passados: MeuAgendamento[]}` (futuros do mais próximo ao mais distante, passados do mais recente ao mais antigo); `rotuloStatus(s: string): string` para os 7 valores do enum (`confirmado` "Confirmado", `reagendamento_pendente` "Aguardando a Rachel", `concluido` "Concluído", `faltou` "Faltou", `cancelado` "Cancelado", `reagendado` "Reagendado", `recusado` "Pedido recusado"; desconhecido → o próprio texto); `formatarInicio(iso: string): string` em `America/Sao_Paulo`, no formato `ter, 02/12 às 14:30`.
- A página: sem sessão mostra `<FormularioConta />`; com sessão, lista de `meus_agendamentos` (`select('*').order('inicio')`) em "Próximos" e "Histórico", lista vazia com texto e link para `/agendar`, erro com "Tentar de novo". Botão "Sair". `useSeoMeta` com `robots: 'noindex'`.

- [ ] **Passo 1: Testes de `agendamentos.test.ts`:** `formatarInicio('2026-12-02T02:30:00Z')` → `qua, 01/12 às 23:30` (virada de dia em São Paulo); `separar` divide no instante dado e ordena; `rotuloStatus` para os 7 valores e para um desconhecido; `mapearAgendamento` converte os nomes.
- [ ] **Passo 2: e2e (falhando)** em `area.spec.ts`: criar conta e agendar pela API; abrir `/meus-agendamentos` (sessão nova, pede e-mail e senha), entrar, ver o agendamento em "Próximos" com status "Confirmado"; lista vazia para conta sem agendamento; **uma conta não vê o agendamento de outra**; "Sair" volta ao formulário; indo de `/agendar` por link do menu para `/meus-agendamentos` **sem recarregar** a página a sessão continua (sem pedir senha).
- [ ] **Passo 3: Rodar e ver falhar; implementar; rodar e ver passar.**
- [ ] **Passo 4: Commit.**

---

### Task 11: Meus dados: editar, promoções, senha e baixar

**Arquivos:**
- Criar: `frontend/app/features/conta/MeusDados.vue`
- Modificar: `frontend/app/features/conta/MeusAgendamentos.vue` (inclui a seção "Meus dados"), `frontend/app/features/agendamento/lib/validacao.ts`
- Teste: `frontend/app/features/agendamento/lib/validacao.test.ts`, `frontend/tests/e2e/area.spec.ts`

**Interfaces:**
- Produz: `validarNomeCelular(d: {nome: string; celular: string}): Partial<Record<'nome' | 'celular', string>>` (mesmas regras de hoje).
- Seção "Meus dados": mostra nome e celular editáveis (carregados de `clientes`, `select('nome,celular').single()`), e-mail só para leitura, salvar com `rpc('atualizar_meus_dados', {p_nome, p_celular})`; o botão de promoções reflete o último `consentimentos` do tipo `promocoes_email` (`order('registrado_em', {ascending: false}).limit(1)`) e grava com `rpc('definir_consentimento_promocoes', {p_concedido})`; "Alterar senha" (`auth.updateUser({password})`, mesmas regras de 8 a 72); "Baixar meus dados" chama `rpc('exportar_meus_dados')` e entrega `meus-dados.json` como download (`Blob`), sem guardar nada.

- [ ] **Passo 1: Teste unitário:** `validarNomeCelular` recusa nome de 1 letra e celular sem DDD, aceita `{nome: 'Ana Souza', celular: '(11) 91234-5678'}`.
- [ ] **Passo 2: e2e (falhando):** editar nome e celular persiste ao recarregar e entrar de novo; desligar e ligar promoções funciona e a **API** mostra duas linhas novas em `consentimentos`; alterar a senha e entrar com a nova (a antiga falha); "Baixar meus dados" dispara um download `.json` que contém o e-mail da conta e **não** contém agendamentos de outra conta; nome inválido mostra a mensagem do campo.
- [ ] **Passo 3: Rodar e ver falhar; implementar; rodar e ver passar.**
- [ ] **Passo 4: Commit.**

---

### Task 12: Excluir a conta (Edge Function e tela)

**Arquivos:**
- Criar: `supabase/functions/excluir-conta/handler.ts`, `supabase/functions/excluir-conta/index.ts`, `frontend/app/features/conta/ExcluirConta.vue`
- Modificar: `frontend/app/features/conta/MeusAgendamentos.vue`, `.github/workflows/ci.yml` (incluir o `edge-runtime` no stack do `verificar`, se a função precisar dele para responder), `supabase/config.jsonc` (se a CLI exigir declarar a função)
- Teste: `frontend/tests/excluir-conta.test.ts`, `frontend/tests/e2e/area.spec.ts`

**Interfaces:**
- Produz: `criarHandler(deps: {autenticar(token: string): Promise<{id: string} | null>; apagarUsuario(userId: string): Promise<void>}): (req: Request) => Promise<Response>` em `handler.ts` (só APIs web padrão, sem imports de Deno, para rodar no vitest).
- `index.ts` (Deno): cria o cliente com `SUPABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` (injetadas pela plataforma), `autenticar` usa `auth.getUser(token)`, `apagarUsuario` chama `auth.admin.deleteUser`. Emenda: sem `anonimizar` (a função só apaga o usuário; apagar o usuário já anonimiza a ficha e cancela os futuros pelo gatilho do banco, na mesma transação do Auth, e a operação continua repetível se falhar (anonimizar antes bane a conta e trava a nova tentativa).)
- Comportamento do handler: `OPTIONS` → 204 com CORS (`Access-Control-Allow-Origin: *`, métodos `POST, OPTIONS`, cabeçalhos `authorization, content-type, apikey, x-client-info`; vale `*` porque a autenticação é por token no cabeçalho, não por cookie); método diferente de `POST` → 405; sem `Authorization: Bearer` ou token inválido → 401, sem chamar nada; sucesso → 200 `{ok: true}`; falha em `apagarUsuario` → 500 com um marcador fixo no log, sem dado pessoal, e a mesma pessoa pode tentar de novo. O corpo nunca devolve detalhe interno nem dado pessoal.
- `ExcluirConta.vue`: botão "Excluir minha conta" abre um aviso em linha (não um novo componente) explicando que os dados pessoais são apagados, os horários futuros cancelados e que não dá para desfazer; só "Sim, excluir minha conta" chama `fetch(<url>/functions/v1/excluir-conta, {method: 'POST', headers: {Authorization: 'Bearer <access_token>', apikey: <anon>}})`; sucesso → `sair()` e mensagem "Conta excluída."; erro → mensagem e o botão volta.

- [ ] **Passo 1: Testes de `excluir-conta.test.ts`** (importando `../../supabase/functions/excluir-conta/handler` com dependências falsas): um por comportamento do parágrafo acima, incluindo que `apagarUsuario` recebe o id do token, que uma nova tentativa depois de falha chega de novo a `apagarUsuario`, e que com token inválido nenhuma dependência é chamada.
- [ ] **Passo 2: Rodar e ver falhar; implementar `handler.ts`, `index.ts` e `ExcluirConta.vue`; rodar e ver passar.**
- [ ] **Passo 3: e2e (falhando e depois passando):** criar conta, agendar, excluir pela tela; entrar de novo com a mesma senha falha com "E-mail ou senha incorretos."; pelo banco (`pg`, URL padrão do db local) o agendamento futuro está `cancelado` e a ficha não tem nome, e-mail nem celular. Conferir na CLI se `supabase start` serve a função; se não, o job do CI e o roteiro local iniciam `supabase functions serve` em segundo plano (documentar em `tests/README.md`).
- [ ] **Passo 4: Verificar e abrir o PR da fatia 3 para `feat/front-cliente`.**

---

### Task 13: Backup gratuito e rotina que mantém o projeto ativo

**Arquivos:**
- Criar: `.github/workflows/backup.yml`, `supabase/backup/restaurar-teste.mjs`
- Modificar: `frontend/package.json` (script `db:restaurar-teste`)

**Interfaces:**
- `backup.yml`: `schedule` diário (06:00 UTC) e `workflow_dispatch`; `permissions: {contents: read, actions: write}`; variáveis do repositório `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `AGE_PUBLIC_KEY`; segredo `SUPABASE_DB_URL` (conexão do *pooler* em modo sessão, que aceita IPv4). Passos: (1) atividade: `GET <SUPABASE_URL>/rest/v1/servicos?select=id&limit=1` com a chave `anon` e uma consulta ao banco; (2) instalar `postgresql-client-17` pelo repositório oficial do PostgreSQL e `age`; (3) `pg_dump --format=custom --no-owner --no-privileges --schema=public --schema=private --schema=auth "$SUPABASE_DB_URL"` para um arquivo temporário; (4) criptografar com `age -r "$AGE_PUBLIC_KEY"` e **apagar o arquivo sem criptografia**; (5) `actions/upload-artifact` do `.age` com `retention-days: 30`; (6) reativar o próprio workflow: `gh workflow enable backup.yml` com `GH_TOKEN: ${{ github.token }}`. Nada do conteúdo do banco nem da URL de conexão aparece no log (`::add-mask::` na URL; sem `set -x`). Ações fixadas por SHA.
- `restaurar-teste.mjs`: prova a restauração localmente, contra o stack do Supabase local. Passos: cria uma conta e um agendamento pela API, faz o mesmo `pg_dump` (contra o banco local), recria o banco (`db reset --no-seed`), restaura com `pg_restore` e confere que (a) a ficha, o agendamento e os consentimentos voltaram com os mesmos valores e (b) **o login da mesma conta com a mesma senha funciona**. Escolher as opções do `pg_restore` (por exemplo `--data-only` com gatilhos desativados) para que o gatilho `ao_criar_usuario` não duplique a ficha; documentar a escolha em comentário de uma linha.

- [ ] **Passo 1: Escrever `restaurar-teste.mjs`** com as duas conferências acima como `assert`.
- [ ] **Passo 2: Rodar e ver falhar** (sem a opção certa de restauração a ficha duplica ou o login falha).
- [ ] **Passo 3: Acertar o dump/restauração até passar.** O comando equivalente usado aqui é o mesmo do workflow (só muda a URL), para o teste provar o que a rotina faz.
- [ ] **Passo 4: Escrever `backup.yml`** e validar a sintaxe (`npx --yes @action-validator/cli` ou `actionlint`); disparar manualmente (`workflow_dispatch`) **só depois** que o dono tiver criado o projeto real e as variáveis (fica para o roteiro da tarefa 14: aqui o workflow pode ficar com `if: vars.SUPABASE_URL != ''` para não falhar antes disso).
- [ ] **Passo 5: Commit.**

---

### Task 14: Roteiro para o dono criar o projeto real e documentação final

**Arquivos:**
- Criar: `docs/ops/projeto-supabase.md`
- Modificar: `DESIGN.md` (seção do Supabase e pendências), `frontend/tests/README.md`, `docs/product/REQUIREMENTS.md` (RF-13 e RF-16 com o que foi entregue)

- [ ] **Passo 1: Escrever `docs/ops/projeto-supabase.md`** para quem nunca usou o Supabase, passo a passo e sem jargão: criar a conta; criar o projeto na região **South America (São Paulo)**; conferir na tela de criação se não pede cartão e se o plano é o gratuito; anotar a URL e a chave `anon`; ligar a CLI ao projeto (`supabase link`) e aplicar as migrações (`supabase db push`, **sem** `seed.sql`); no painel do Auth: confirmação de e-mail desligada, senha mínima 8, login anônimo desligado, `site_url` com o endereço do site; publicar a função (`supabase functions deploy excluir-conta`); gerar o par de chaves do backup (`age-keygen`), guardar a privada fora do GitHub e do repositório (gerenciador de senhas e uma cópia offline), colocar a pública em `AGE_PUBLIC_KEY`; criar os segredos e variáveis do repositório (`SUPABASE_DB_URL`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `AGE_PUBLIC_KEY`) e as mesmas duas variáveis públicas no job `deploy` do `ci.yml`; disparar o backup uma vez e **restaurar essa cópia localmente** para confirmar; cadastrar os serviços e o expediente reais (por SQL Editor, até existir o painel); criar a conta da Rachel como admin (`private.admins` e TOTP; descrever como está no `DESIGN.md`); remover o `noindex` do layout; só então o PR final de `feat/front-cliente` para a `main`. Incluir o que fazer se o projeto for pausado e como restaurar.
- [ ] **Passo 2: Atualizar `DESIGN.md`** (o site agora fala com o banco; como rodar tudo local; decisões desta fase; pendências: troca de e-mail, redefinição de senha pela Rachel, cupom, cancelar e reagendar, versão dos textos legais ainda em rascunho, o `README` de testes) e `tests/README.md` (e2e com o banco: `db:start`, `db:reset`, `db:env`, `test:e2e`, função de exclusão, `db:cadastro`, `db:restaurar-teste`).
- [ ] **Passo 3: Verificar links e comandos citados** (cada comando do roteiro que dá para rodar localmente roda).
- [ ] **Passo 4: Commit.**

---

### Task 15: Revisões de fechamento da fase

**Arquivos:** os que as revisões apontarem.

- [ ] **Passo 1: Revisão de interface**, em um subagente ou na sessão: `break-ui` (nome longo, e-mail sem quebra, lista vazia, 3 agendamentos futuros, muitos passados), `mobile-native` (campo de senha com zoom no iOS, teclado cobrindo o botão, área segura), `/review-animations` no diff, e `/impeccable audit` nas telas novas.
- [ ] **Passo 2: Revisão de segurança e LGPD** no diff inteiro da branch contra a `main`: skills `frontend-security`, `review-security` e `lgpd`. Conferir de forma explícita: nada em `localStorage`/`sessionStorage`/cookie; nenhuma chave além da `anon` no código e no `.output`; a CSP final do build; o `backup.yml` não expõe dado no log nem artefato sem criptografia; a função de exclusão não vaza detalhe.
- [ ] **Passo 3: Corrigir o que for real, com teste**, e abrir o **PR da fatia 4 para `feat/front-cliente`**.
- [ ] **Passo 4: Avisar o dono** de que o código está pronto e o próximo passo é o roteiro `docs/ops/projeto-supabase.md`.

---

## Autoverificação

- **Cobertura da spec:** leitura de serviços, horários e expediente (tarefas 3 a 5); cliente, CSP e variáveis (2); cadastro e entrada, e-mail repetido avisando, erro de login genérico (6 e 7); confirmação com disputa de horário, duplo clique e limite (8); textos legais e rodapé (9); `/meus-agendamentos`, meus dados, promoções, alterar senha, baixar dados (10 e 11); exclusão com Edge Function (12); backup criptografado, restauração testada, reativação própria e atividade diária (13); roteiro do projeto real e do backup (14); limpeza dos mocks e do cupom (5); revisões do `CLAUDE.md` (15). A fatia 5 da spec é deliberadamente guiada, fora do plano.
- **Desvio da spec, por decisão minha:** "Já tenho conta" só chama `aceitar_termos_vigentes`; ficha sem nome ou celular aparece como erro `DADOS_INCOMPLETOS` apontando para "Meus dados" (evita uma tela a mais para um caso quase impossível, já que o cadastro valida os campos).
- **Consistência de tipos:** `Servico` (tarefa 3) é usado em `resolverInicial` (4); `Dados.senha` e `traduzirErro` (6) alimentam 7 e 8; `useSessao` (6) alimenta 7, 8 e 10; `FormularioConta` (7) é reaproveitado em 10.
- **Pendência conhecida do plano:** nomes das chaves de `supabase status -o env` e a forma exata de o `supabase start` servir a função (tarefas 1, 2, 12) precisam ser conferidas na CLI 3.4; os passos dizem o que fazer se divergirem.
