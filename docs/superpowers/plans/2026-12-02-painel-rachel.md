# Painel da Rachel — plano de implementação

**Status em 06/12/2026:** executado (o painel está em `/painel`); os passos ficaram sem marcar. Este arquivo é o registro do que foi decidido. Duas diferenças do código atual: a função `redefinir-senha` não tem o passo `encerrarSessoes` (ela conta com o Auth encerrar as sessões ao trocar a senha), e os testes pgTAP não têm um README próprio: estão descritos em `frontend/tests/README.md`. O visual final das telas do painel continua por escolher com `/prototype`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a Rachel opera a agenda pelo celular, em `/painel`: serviços, faixas de horário semana a semana, agenda com mudança de situação, reserva feita por ela, clientes e redefinição de senha.

**Architecture:** o banco troca o horário fixo (`expediente`) por faixas com data e ganha `mostrar_duracao`, uma função para anonimizar ficha manual e uma `sou_admin()`. O painel é uma área do mesmo site Nuxt, com um cliente Supabase próprio que guarda a sessão no aparelho (até 7 dias); tudo de admin passa pela RLS e pelas funções que já exigem `private.admins` + aal2. Redefinir senha é uma Edge Function nova no padrão de `excluir-conta`.

**Tech Stack:** Postgres 17 + pgTAP (Supabase local), Nuxt 4 / Vue 3 / shadcn-vue / Tailwind v4, `@supabase/supabase-js` (MFA TOTP), Deno (Edge Function), vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-02-painel-rachel-design.md` (leia antes; a seção "Respostas à leitura do construtor" fecha as regras finas).

## Como as tarefas viram PRs

Branch de trabalho: `feat/painel-rachel` (já existe, a partir de `feat/front-cliente`, com o design). Um PR por fatia, todos para `feat/front-cliente`, empilhados, mesclados **de cima para baixo** (o último primeiro) ou um a um conforme o dono preferir; o controlador abre cada PR quando a fatia fecha.

| Fatia | Branch | Tarefas |
|---|---|---|
| A. Banco | `feat/painel-banco` | 1 a 3 |
| B. Site da cliente | `feat/painel-site` | 4 |
| C. Painel | `feat/painel-telas` | 5 a 10 |
| D. Senha e fechamento | `feat/painel-fechamento` | 11 e 12 |

## Restrições globais

- **Custo R$ 0.** Nenhuma dependência nova (o QR code do TOTP vem pronto do Supabase como SVG; o gerador de código TOTP dos testes é escrito com `node:crypto`).
- **Administradora = linha em `private.admins` + sessão aal2** (`private.eh_admin()`). Nenhuma tela do painel lê dado de cliente sem isso. Nunca criar admin pelo site.
- **Sessão do painel lembrada no aparelho, só no painel:** cliente Supabase próprio, `persistSession: true`, `storageKey: 'painel-sessao'`, `localStorage`; validade máxima de **7 dias** contada no aparelho; "Sair" apaga. O cliente do site da cliente (`useSupabase`) não muda (só memória). Nunca guardar dado de cliente no navegador; a data da "última visita" (`painel-ultima-visita`) é a única outra coisa guardada.
- **Fuso sempre `America/Sao_Paulo`** para "hoje", dias e semanas (semana = domingo a sábado), nunca o relógio do aparelho.
- **Faixas só de hoje em diante** (tela e política). Aviso, sem bloqueio, para faixa além de `dias_abertos`.
- **Nada muda em reserva existente** por mudança de serviço ou de faixa.
- **Interface (`CLAUDE.md`):** só shadcn-vue já existente ou adicionado pela CLI (ler a doc antes; depois do `add`, conferir que o `@import` do Google Fonts não voltou ao `main.css` e que as classes usam `data-state`, não variantes mortas); Tailwind só com tokens, sem `[...]`; movimento só com `entrada`, `toque`, `transicao-controle`; `npm run check:tokens` verde. Celular primeiro. **O visual final das telas do painel é escolhido pelo dono com `/prototype` depois deste plano**: aqui as telas são funcionais, com os componentes existentes, sem polimento visual.
- Erros mostrados sempre via `traduzirErro` (`frontend/app/features/agendamento/lib/erros.ts`); acrescentar ali os códigos novos.
- Textos em português do Brasil. Comentário só para um porquê não óbvio, uma linha. Commits em português com a linha `Co-Authored-By` que a sessão indicar.
- Cada tarefa termina com `npm run lint`, `npm run typecheck`, `npm test` verdes (em `frontend/`); tarefas de banco também com `npm run db:test` (os dois fusos); tarefas de tela também com `npm run test:e2e` (com `npm run db:reset` antes).

## Foco da revisão

1. **Código TOTP errado, vencido ou digitado com espaço** → mensagem clara e nova tentativa, sem travar a conta nem entrar em laço; sem fator ativo, a tela de ativação; conta sem linha em `private.admins` → "acesso só da administradora" sem nenhum dado (tarefa 5).
2. **Sessão guardada com mais de 7 dias, ou "Sair"** → o painel apaga `painel-sessao` e `painel-entrou-em` e volta para a entrada; recarregar dentro dos 7 dias não pede senha (tarefa 5).
3. **Faixa que se sobrepõe a outra do mesmo dia, termina antes de começar, ou é de um dia passado** → recusada com mensagem; nada é salvo pela metade quando "copiar a semana" falha no meio (tarefa 9).
4. **Aparelho em outro fuso, ou virada de domingo** → a semana e o "hoje" do painel são os de São Paulo (tarefa 9, lib de semana).
5. **Preço digitado como "180", "180,5", "R$ 1.234,56" ou vazio** → centavos corretos ou erro no campo, nunca preço zero por engano (tarefa 8).

---

### Task 1: Faixas com data no lugar do horário fixo

**Files:**
- Create: `supabase/migrations/20261202000100_faixas_atendimento.sql`
- Modify: `supabase/seed.sql` (troca `expediente` por faixas relativas à data em que roda)
- Modify: `supabase/tests/020_cadastro_e_agenda.sql`, `030_horarios.sql`, `040_agendar.sql`, `060_rls.sql`, `070_admin.sql` (tudo que usa `expediente` passa a usar faixas)
- Modify: `supabase/helpers-teste.sql` (helper `testes.faixas(p_de date, p_ate date, p_inicio time, p_fim time)` que cria a mesma faixa em cada dia do intervalo)

**Interfaces:**
- Produz: tabela `public.faixas_atendimento (id bigint generated always as identity primary key, data date not null, hora_inicio time not null, hora_fim time not null, criado_em timestamptz not null default now())`, com `check (extract(second from hora_inicio) = 0 and extract(second from hora_fim) = 0)`, `check (hora_fim > hora_inicio)` e `exclude using gist (data with =, faixa_horario(hora_inicio, hora_fim, '[)') with &&)` (o tipo `faixa_horario` já existe); índice por `data`.
- Produz: RLS `faixas_leitura` (select para `anon, authenticated`, `using (true)`) e `faixas_admin` (for all para `authenticated`, `using` e `with check` = `(select private.eh_admin()) and data >= private.hoje()`); grants iguais aos que `expediente` tinha.
- Produz: `private.slots_livres` lendo `faixas_atendimento` (`join ... on f.data = dia.data`) em vez de `expediente`; assinatura e o resto da lógica (antecedência, intervalo, bloqueios, `dias_abertos`) não mudam.
- Produz: `drop table public.expediente` (com políticas e constraint).

- [ ] **Step 1: Migrar os testes pgTAP para faixas (vermelho).** Em cada arquivo, substituir os `insert into public.expediente` pelo helper `testes.faixas` com as mesmas janelas nos dias que o teste usa (`testes.proxima_data` já dá as datas); trocar as asserções de estrutura de `expediente` pelas de `faixas_atendimento` (`columns_are`, lista de tabelas, privilégios de `anon`/cliente/admin no padrão da matriz de `060_rls.sql`, políticas em `pg_policies`). Acrescentar em `030_horarios.sql`: (a) dia sem faixa não oferece horário; (b) duas faixas no mesmo dia geram horários nas duas e nenhum na pausa; (c) faixa mais curta que a duração do serviço não gera horário; (d) faixa em dia além de `dias_abertos` não aparece. Em `060_rls.sql`: admin aal2 não insere faixa com `data` de ontem (`with check`), insere a de hoje; cliente e anon não escrevem. Em `020`: sobreposição no mesmo dia é recusada (`23P01`), dias diferentes com o mesmo horário passam.
- [ ] **Step 2: Rodar e ver falhar.** `npm run db:test` (de `frontend/`): falha porque `faixas_atendimento` não existe.
- [ ] **Step 3: Escrever a migration** com o conteúdo das Interfaces, e o `seed.sql` criando faixas para os próximos 35 dias a partir de `current_date` no fuso de São Paulo, repetindo o padrão atual (terça a sexta 09:00–12:00 e 13:00–19:00; sábado 08:00–14:00), para os e2e continuarem achando horários.
- [ ] **Step 4: Rodar e ver passar** `npm run db:test` (os dois fusos), `npm run db:concorrencia` e `npm run db:reset` seguido de `npm run db:cadastro`. O e2e de `/contato` e o da página inicial que leem `expediente` só voltam a passar na tarefa 4 (mesma branch de integração, nada é publicado antes); não rodar a suíte e2e inteira nesta tarefa, só confirmar que as falhas são essas.
- [ ] **Step 5: Commit.**

---

### Task 2: "Mostrar duração" no serviço e `sou_admin()`

**Files:**
- Create: `supabase/migrations/20261202000200_servico_mostrar_duracao.sql`
- Modify: `supabase/tests/020_cadastro_e_agenda.sql`, `060_rls.sql`

**Interfaces:**
- Produz: `alter table public.servicos add column mostrar_duracao boolean not null default true`.
- Produz: `public.sou_admin() returns boolean` (`language sql stable security invoker set search_path = ''`, corpo `select private.eh_admin()`), `grant execute` só a `authenticated`, revogada de `public`/`anon`.

- [ ] **Step 1: Testes (vermelho):** a coluna existe com default `true`; `sou_admin()` devolve `true` para admin com aal2, `false` para admin com aal1 e para cliente; `anon` não executa (`42501`).
- [ ] **Step 2: Rodar e ver falhar.**
- [ ] **Step 3: Migration.**
- [ ] **Step 4: Rodar e ver passar** `npm run db:test`.
- [ ] **Step 5: Commit.**

---

### Task 3: Anonimizar ficha manual a pedido

**Files:**
- Create: `supabase/migrations/20261202000300_admin_anonimizar_ficha.sql`
- Modify: `supabase/tests/070_admin.sql`

**Interfaces:**
- Produz: `public.admin_anonimizar_ficha_manual(p_cliente_id uuid) returns void` (envelope `security invoker` de uma `private.` `security definer`, no padrão das outras `admin_*` de `20261201000900_admin.sql`, mesmos grants/revokes). Regras: não admin → `42501 ACESSO_NEGADO`; ficha inexistente ou já anonimizada → `CLIENTE_NAO_ENCONTRADO`; ficha com `user_id` → `FICHA_COM_CONTA`; senão, numa transação com o lock da agenda (`pg_advisory_xact_lock(private.chave_agenda())`): reservas futuras `confirmado`/`reagendamento_pendente` dessa ficha viram `cancelado` com `app.motivo_status = 'ficha apagada a pedido'`, e a ficha fica com `nome`, `email`, `celular` nulos e `anonimizado_em = now()` (o check `clientes_anonimizada_sem_dados` já exige isso).

- [ ] **Step 1: Testes (vermelho)** para cada regra acima, mais: reserva passada da ficha fica intacta; `historico_status` registra o motivo; uma segunda chamada dá `CLIENTE_NAO_ENCONTRADO`.
- [ ] **Step 2: Rodar e ver falhar. Step 3: migration. Step 4: `npm run db:test` verde. Step 5: commit.** (Fim da fatia A: o controlador abre o PR.)

---

### Task 4: Site da cliente com faixas e duração escondida

**Files:**
- Modify: `frontend/app/features/agendamento/lib/servicos.ts` (+ teste), `frontend/app/components/PrecoDuracao.vue`, e os usos: `pages/servicos.vue`, `pages/index.vue`, `features/agendamento/Agendamento.vue`, `ResumoAgendamento.vue`, `ProximosHorarios.vue`, `features/conta/CartaoAgendamento.vue` se mostrar duração
- Modify: `frontend/app/pages/contato.vue`; Delete: `frontend/app/composables/useExpediente.ts` e `frontend/app/features/agendamento/lib/expediente.ts` (+ teste), se nada mais usar (Grep)
- Modify: `frontend/app/features/agendamento/lib/erros.ts` (+ teste): mensagem para `23P01` em faixas não é preciso aqui; só o que esta tarefa usa
- Test: `frontend/tests/e2e/leitura.spec.ts` (ou o arquivo que já cobre `/servicos` e `/contato`)

**Interfaces:**
- Modifica: `type Servico` ganha `mostrarDuracao: boolean`; `LinhaServico` ganha `mostrar_duracao: boolean`; `mapearServico` mapeia; a consulta de `useServicos` pede a coluna.
- `PrecoDuracao` recebe `mostrarDuracao` e só mostra a duração quando `true` (o preço sempre aparece).

- [ ] **Step 1: Testes (vermelho):** unitário de `mapearServico` com `mostrar_duracao: false`; e2e: com um serviço marcado `mostrar_duracao = false` pelo `pg`, `/servicos`, a etapa 1 do assistente, o resumo e "Pronto" não mostram o texto de duração dele, e outro serviço continua mostrando; `/contato` não tem mais o cartão de horários fixos e tem o link "Ver horários livres" para `/agendar`.
- [ ] **Step 2: Rodar e ver falhar. Step 3: implementar. Step 4: `npm test`, `npm run test:e2e` (após `db:reset`) verdes; Grep por `expediente` em `frontend/app` sem resultado. Step 5: commit.** (Fim da fatia B.)

---

### Task 5: Entrada no painel (senha, TOTP, sessão lembrada)

**Files:**
- Modify: `frontend/app/composables/useSupabase.ts` (exportar `buscarComLimite` para reuso)
- Create: `frontend/app/composables/useSupabasePainel.ts`, `frontend/app/composables/usePainel.ts`, `frontend/app/layouts/painel.vue`, `frontend/app/pages/painel/index.vue` (a agenda entra na tarefa 6; aqui só a casca), `frontend/app/features/painel/EntrarPainel.vue`, `frontend/app/features/painel/lib/sessao.ts` (+ teste)
- Modify: `frontend/app/features/agendamento/lib/erros.ts` (+ teste): códigos do MFA (`mfa_verification_failed`, `mfa_challenge_expired`, `mfa_factor_not_found` e o que o supabase-js 2.120 realmente devolve: conferir nos tipos) → "Código inválido ou vencido. Tente de novo."
- Create: `frontend/tests/e2e/totp.ts` (gerador TOTP RFC 6238, SHA-1, 30 s, 6 dígitos, segredo base32, com `node:crypto`), `frontend/tests/e2e/painel.spec.ts`
- Modify: `frontend/tests/e2e/ajudantes.ts`: `criarAdminApi(opcoes?: {comFator?: boolean}): Promise<{email: string; segredo: string | null}>` (cadastra pela API, insere em `private.admins` pelo `pg` e, com `comFator` (padrão `true`), ativa o fator TOTP pela API `/auth/v1/factors` com o token e confirma com um código gerado; sem fator, `segredo` é `null`)

**Interfaces:**
- Produz: `useSupabasePainel(): SupabaseClient` (singleton; `auth: {persistSession: true, storageKey: 'painel-sessao', storage: localStorage, autoRefreshToken: true, detectSessionInUrl: false}`, `global.fetch: buscarComLimite`; só no navegador).
- Produz: `sessaoVencida(entrouEm: number | null, agora: number): boolean` em `lib/sessao.ts` (vencida se `null` ou mais de 7 × 24 h), com testes de borda (exatamente 7 dias = ainda vale; 7 dias + 1 ms = vencida).
- Produz: `usePainel()` → `{estado: Ref<'carregando' | 'entrar' | 'codigo' | 'ativar' | 'negado' | 'pronto'>, entrar(email: string, senha: string): Promise<void>, verificarCodigo(codigo: string): Promise<void>, iniciarAtivacao(): Promise<{qrSvg: string; segredo: string}>, confirmarAtivacao(codigo: string): Promise<void>, sair(): Promise<void>}`. Fluxo: após a senha, `mfa.getAuthenticatorAssuranceLevel()`; sem fator verificado → `ativar`; com fator → `codigo`; aal2 → `rpc('sou_admin')`: `false` → `negado` (e sai), `true` → grava `painel-entrou-em` e `pronto`. Ao abrir, se há sessão guardada: `sessaoVencida` → `sair()`; senão confere aal2 e `sou_admin` de novo. `sair()` faz `signOut({scope: 'local'})` e apaga `painel-entrou-em`. O código digitado é aparado de espaços.
- O layout `painel.vue`: `useSeoMeta({robots: 'noindex'})`, sem o menu do site, navegação do painel (Agenda, Marcar, Serviços, Horários, Clientes, Sair), e só mostra o conteúdo em `pronto` (`ClientOnly`).

- [ ] **Step 1: Testes (vermelho):** unitários de `sessaoVencida` e do gerador TOTP (vetor do RFC 6238 em SHA-1: segredo ASCII `12345678901234567890`, T=59 → `287082`); e2e em `painel.spec.ts`: (a) admin sem fator (`criarAdminApi({comFator: false})`) ativa o fator na tela (lê o segredo exibido em texto junto do QR), entra e vê a casca; (b) recarregar a página continua dentro sem pedir senha; (c) `localStorage` tem só `painel-sessao`, `painel-entrou-em` e, depois da agenda, `painel-ultima-visita`; (d) com `painel-entrou-em` de 8 dias atrás, recarregar pede a senha; (e) código errado mostra a mensagem e deixa tentar de novo; (f) uma cliente comum (conta criada com `criarContaApi`) que entra em `/painel` vê "Acesso só da administradora." e nenhuma requisição a `agenda_admin` é feita; (g) "Sair" volta para a entrada e limpa o armazenamento; (h) o site da cliente continua sem nada em `localStorage` (o teste existente segue verde).
- [ ] **Step 2: Rodar e ver falhar. Step 3: implementar. Step 4: verdes (`npm test`, `npm run test:e2e`). Step 5: commit.**

---

### Task 6: Agenda

**Files:**
- Create: `frontend/app/features/painel/AgendaPainel.vue`, `frontend/app/features/painel/lib/semana.ts` (+ teste), `frontend/app/features/painel/lib/agenda.ts` (+ teste)
- Modify: `frontend/app/pages/painel/index.vue`; `erros.ts` (+ teste): `TRANSICAO_INVALIDA`, `ACESSO_NEGADO`
- Test: `frontend/tests/e2e/painel.spec.ts`

**Interfaces:**
- Produz (em `lib/semana.ts`, usado também nas tarefas 7 e 9): `hojeSP(agora?: Date): string` (`AAAA-MM-DD` em São Paulo); `semanaDe(data: string): {inicio: string; fim: string; dias: string[]}` (domingo a sábado); `somarDias(data: string, n: number): string`. Sem `Date` local: aritmética em UTC ao meio-dia, como `agenda.ts` já faz.
- Produz (em `lib/agenda.ts`): `agruparPorDia(linhas: LinhaAgenda[]): Map<string, LinhaAgenda[]>` em São Paulo e `eNova(criadoEm: string, ultimaVisita: string | null): boolean`. `LinhaAgenda` = colunas de `agenda_admin` + `criado_em` (se a view não tiver `criado_em`, ler de `agendamentos` por `id`, que a admin enxerga pela RLS).
- A tela: alternar dia/semana; navegar semanas; cada reserva com horário, serviço, nome, celular (link `https://wa.me/55<celular>`), situação em texto; botões conforme as transições que `admin_alterar_status` aceita (confirmado → concluído/faltou/cancelado; concluído ↔ faltou; concluído/faltou/cancelado → confirmado); cancelar pede confirmação com motivo opcional; reserva com `criado_em` depois de `painel-ultima-visita` ganha o rótulo "Nova"; ao sair da agenda, gravar a visita.

- [ ] **Step 1: Testes (vermelho):** unitários de `hojeSP` com `2026-12-07T02:30:00Z` → `2026-12-06` (domingo, 23:30 em SP) e `semanaDe('2026-12-06')` → início `2026-12-06`, fim `2026-12-12`; `semanaDe('2026-12-05')` (sábado) → início `2026-11-29`; `agruparPorDia` e `eNova`. e2e: reserva criada pela API aparece no dia certo com nome e celular; marcar "concluído" numa reserva passada (criada pelo `pg`) muda a situação no banco; "cancelado" pede confirmação e grava o motivo no `historico_status`; reserva nova desde a última visita aparece com "Nova" e deixa de aparecer depois de sair e voltar.
- [ ] **Step 2: Rodar e ver falhar. Step 3: implementar. Step 4: verdes. Step 5: commit.**

---

### Task 7: Marcar horário pela Rachel

**Files:**
- Create: `frontend/app/features/painel/MarcarPainel.vue`, `frontend/app/pages/painel/marcar.vue`
- Modify: `erros.ts` (+ teste): `CLIENTE_AMBIGUO`, `CLIENTE_NAO_ENCONTRADO`, `PRECO_INVALIDO` (as mensagens do banco em `details` já servem: usar o caminho P0001 existente)
- Test: `painel.spec.ts`

**Interfaces:**
- Consome: `admin_criar_agendamento(p_servico_id, p_data, p_hora, p_cliente_id?, p_nome?, p_celular?, p_email?, p_preco_centavos?)`; `horarios_disponiveis(p_servico_id)` para sugerir horários; `resumo_clientes` para buscar cliente (nome ou celular, sem acento e sem formatação no celular); `centavosDeReais` da tarefa 8 (se a tarefa 8 ainda não existir, criá-la aqui em `lib/reais.ts` com os testes listados na tarefa 8).
- A tela: serviço (inclui inativos? não: só ativos, o banco recusa inativo), dia (calendário existente), hora (sugestões dos livres + campo livre `HH:MM`), cliente existente **ou** nova (nome e celular obrigatórios, e-mail opcional; nunca os dois — o botão de alternar limpa o outro lado), preço pré-preenchido em reais e editável. Sucesso volta para a agenda no dia escolhido.

- [ ] **Step 1: e2e (vermelho):** marcar para cliente nova cria a ficha manual e a reserva (conferir pelo `pg`); marcar para cliente existente achada pela busca; preço alterado é gravado; hora fora das faixas é aceita (o banco permite); hora ocupada mostra "Esse horário acabou de ser reservado".
- [ ] **Step 2–5:** falhar, implementar, verdes, commit.

---

### Task 8: Serviços

**Files:**
- Create: `frontend/app/features/painel/ServicosPainel.vue`, `frontend/app/pages/painel/servicos.vue`, `frontend/app/features/painel/lib/reais.ts` (+ teste) se a tarefa 7 não criou
- Modify: `erros.ts` (+ teste): `23505` em `servicos.slug` → "Já existe um serviço com esse endereço curto."; `23514` (check) → "Confira os campos do serviço."
- Test: `painel.spec.ts`

**Interfaces:**
- Produz: `centavosDeReais(texto: string): number | null` (aceita "180", "180,5", "180,50", "R$ 1.234,56", com espaços; recusa vazio, negativo, letras, mais de 2 casas → `null`) e `reaisDeCentavos(c: number): string` ("180,00"). `slugDe(nome: string): string` (minúsculas, sem acento, hífens, até 40, só `[a-z0-9-]`).
- A tela: lista com ativos e inativos (a admin lê todos pela RLS `servicos_admin`); criar e editar nome, nome curto (até 20), descrição (até 500), preço, duração em minutos (5 a 720), "mostrar duração para a cliente", categoria (escolher existente ou digitar nova: cria em `categorias_servico` antes), ordem, ativo. O `slug` nasce de `slugDe(nome)` na criação e não muda na edição (é a URL). "Apagar" não existe: só desativar.

- [ ] **Step 1: Testes (vermelho):** unitários de `centavosDeReais` para cada formato do foco 5 da revisão e de `slugDe('Alongamento em Gel!')` → `alongamento-em-gel`; e2e: criar serviço com categoria nova aparece em `/servicos` do site; editar preço muda o site e não muda uma reserva já feita (conferir `preco_centavos` da reserva pelo `pg`); desmarcar "mostrar duração" esconde a duração no site; desativar tira do site.
- [ ] **Step 2–5:** falhar, implementar, verdes, commit.

---

### Task 9: Horários da semana

**Files:**
- Create: `frontend/app/features/painel/HorariosPainel.vue`, `frontend/app/pages/painel/horarios.vue`, `frontend/app/features/painel/lib/faixas.ts` (+ teste)
- Modify: `erros.ts` (+ teste): `23P01` em `faixas_atendimento` → "Essa faixa se sobrepõe a outra do mesmo dia."; `42501` ao gravar faixa passada → "Só dá para mexer em faixas de hoje em diante."
- Test: `painel.spec.ts`

**Interfaces:**
- Consome: `semanaDe`, `hojeSP`, `somarDias` (tarefa 6).
- Produz (em `lib/faixas.ts`): `type Faixa = {data: string; horaInicio: string; horaFim: string}`; `copiarSemana(origem: Faixa[], semanaDestino: string, hoje: string): Faixa[]` (desloca 7 dias para a semana de destino e descarta dias antes de `hoje`); `semanasVazias(faixas: Faixa[], hoje: string, n = 4): string[]` (inícios das próximas `n` semanas sem nenhuma faixa); `foraDoHorizonte(data: string, hoje: string, diasAbertos: number): boolean`.
- A tela: escolher a semana (atual e seguintes; semanas passadas só leitura); por dia, listar, adicionar, editar e remover faixas (`HH:MM`–`HH:MM`); "Copiar a semana anterior": se a semana de destino tiver faixas, confirmar antes de substituir; a cópia é uma só operação no banco (apagar as do destino de hoje em diante e inserir as novas numa transação: usar uma função `public.admin_substituir_faixas(p_de date, p_ate date, p_faixas jsonb)` criada nesta tarefa em migration nova `20261202000400_admin_substituir_faixas.sql`, com testes pgTAP: só admin aal2, recusa `p_de < hoje`, desfaz tudo se uma faixa falhar). Antes de remover ou encurtar uma faixa, ou substituir a semana, consultar `agenda_admin` no trecho e, havendo reserva, pedir confirmação listando-as (não bloqueia, não mexe na reserva). Aviso nas faixas além de `dias_abertos`. Lista "Próximas semanas sem horário" com `semanasVazias`.

- [ ] **Step 1: Testes (vermelho):** unitários de `copiarSemana` (descarta passado; desloca datas certas), `semanasVazias`, `foraDoHorizonte`; pgTAP de `admin_substituir_faixas` (inclusive a sobreposição no meio do lote não deixa nada gravado); e2e: criar faixa nova aparece como horário no `/agendar` do site; sobreposição mostra a mensagem; "copiar semana anterior" numa semana vazia cria as faixas; numa semana com reserva pede confirmação citando a reserva e, confirmado, a reserva continua `confirmado`.
- [ ] **Step 2–5:** falhar, implementar (`npm run db:test` também), verdes, commit.

---

### Task 10: Clientes

**Files:**
- Create: `frontend/app/features/painel/ClientesPainel.vue`, `frontend/app/pages/painel/clientes.vue`
- Modify: `erros.ts` (+ teste): `FICHA_COM_CONTA`
- Test: `painel.spec.ts`

**Interfaces:**
- Consome: `resumo_clientes`; `agenda_admin` (histórico por `cliente_id`); `admin_atualizar_cliente_manual(p_cliente_id, p_nome, p_celular, p_email)`; `admin_anonimizar_ficha_manual(p_cliente_id)` (tarefa 3).
- A tela: lista com busca (nome ou celular, sem acento e sem formatação), origem (conta ou manual), total e última reserva; a ficha mostra o histórico. Ficha manual: editar e "Apagar dados desta cliente" (confirmação explicando que nome, celular e e-mail somem, horários futuros são cancelados e o histórico fica sem identificação). Ficha com conta: só leitura aqui; o botão "Redefinir senha" entra na tarefa 11. Fichas anonimizadas não aparecem na lista.

- [ ] **Step 1: e2e (vermelho):** a busca acha por celular digitado com máscara; editar ficha manual grava; apagar ficha manual com reserva futura deixa a ficha sem dados e a reserva `cancelado` (conferir pelo `pg`) e some da lista; ficha com conta não mostra "Apagar".
- [ ] **Step 2–5:** falhar, implementar, verdes, commit. (Fim da fatia C.)

---

### Task 11: Redefinir senha

**Files:**
- Create: `supabase/functions/redefinir-senha/handler.ts`, `supabase/functions/redefinir-senha/index.ts`, `frontend/tests/redefinir-senha.test.ts`
- Modify: `supabase/config.jsonc` (função com `verify_jwt: false`, como `excluir-conta`), `frontend/app/features/painel/ClientesPainel.vue` (botão e exibição única da senha), `frontend/tests/e2e/painel.spec.ts`

**Interfaces:**
- Produz: `criarHandler(deps: {autenticarAdmin(token: string): Promise<boolean>; contaDaFicha(clienteId: string): Promise<string | null>; trocarSenha(userId: string, senha: string): Promise<void>; encerrarSessoes(userId: string): Promise<void>; gerarSenha(): string}): (req: Request) => Promise<Response>` em `handler.ts` (só APIs web; testável no vitest como `excluir-conta`). Contrato: `OPTIONS` → 204 com CORS; não `POST` → 405; sem `Bearer` ou não admin aal2 → 401 sem chamar mais nada; corpo sem `cliente_id` uuid → 400; ficha sem conta → 404 `{ok: false}`; sucesso → 200 `{ok: true, senha}`; falha de `trocarSenha` → 500 sem `senha`; falha de `encerrarSessoes` não muda o 200 (registra só um marcador fixo, sem dado pessoal). Nunca registra senha, token ou e-mail.
- `index.ts`: `autenticarAdmin` chama `rpc('sou_admin')` com um cliente criado com o token de quem chamou (o `sou_admin` já exige aal2); `contaDaFicha` lê `clientes.user_id` com a chave de servidor; `trocarSenha` = `auth.admin.updateUserById(userId, {password})`; `encerrarSessoes` = o que a API admin do supabase-js 2 permitir para encerrar as sessões de um usuário (conferir; se não houver, implementar como função vazia e registrar no relatório e na política); `gerarSenha` = 16 caracteres de `[A-Za-z0-9]` com `crypto.getRandomValues`.
- Tela: em ficha com conta, "Redefinir senha" com confirmação ("A senha antiga deixa de funcionar. Confira pelo WhatsApp que é a própria cliente antes."); a senha provisória aparece uma vez, com botão de copiar e o aviso de que ela some ao sair da tela; nada é guardado.

- [ ] **Step 1: Testes (vermelho):** unitários do handler para cada linha do contrato; e2e real: a admin redefine a senha de uma cliente com conta; entrar com a senha antiga falha e com a provisória funciona.
- [ ] **Step 2–5:** falhar, implementar, verdes, commit.

---

### Task 12: Documentação e revisões de fechamento

**Files:**
- Modify: `docs/ops/projeto-supabase.md` (passo 11 passa a ser feito pelo painel, com o SQL como plano B; passo 12 explica a ativação do TOTP na primeira entrada em `/painel`; publicar a função `redefinir-senha` junto da `excluir-conta`; `db push --remote` das migrations novas antes do PR final; ordem do go-live da spec)
- Modify: `DESIGN.md` (páginas do painel, decisões, pendências: bloqueios sem tela, regras gerais pelo SQL), `docs/product/REQUIREMENTS.md` (RF-20 com faixas por data, RF-22, RF-23, RF-27 entregues), `frontend/app/pages/privacidade.vue` e `termos.vue` (a Rachel pode redefinir a senha a pedido e passa a conhecer a senha provisória até a cliente trocá-la; o painel dela acessa os dados das clientes; manter "em revisão"), `frontend/tests/README.md`
- Modify: `supabase/tests/README` ou onde os testes pgTAP são descritos, se houver

- [ ] **Step 1: Escrever** as mudanças acima, sem inventar fatos (o que não for conferido fica "a confirmar").
- [ ] **Step 2: Revisões** (subagentes do controlador): `frontend-security`, `review-security` e `lgpd` no diff inteiro da branch; `break-ui` e `mobile-native` nas telas do painel; checklist de `/review-animations` aplicado à mão.
- [ ] **Step 3: Corrigir** o que for real, com teste. **Step 4: Commit.** (Fim da fatia D.)

---

## Autoverificação

- **Cobertura da spec:** faixas com data e fim do `expediente` (1); `mostrar_duracao` (2, 4, 8); `sou_admin` e entrada com TOTP e sessão de 7 dias (2, 5); agenda com situação e "Nova" (6); marcar horário com cliente nova ou existente e preço editável (7); serviços editáveis com categoria (8); horários da semana com cópia, aviso de reservas, semanas vazias, passado bloqueado e horizonte (1, 9); clientes com edição e anonimização de ficha manual (3, 10); redefinir senha (11); site da cliente com faixas e contato novo (4); textos legais, roteiro e revisões (12). Ordem do go-live e TOTP confirmado: roteiro (12).
- **Fora:** bloqueios sem tela; regras gerais pelo SQL; visual final pelo `/prototype` depois.
- **Consistência:** `semanaDe/hojeSP/somarDias` (6) usados em 7 e 9; `centavosDeReais` criado na 7 ou 8 (a que vier primeiro) com os testes da 8; `useSupabasePainel` (5) em todas as telas; códigos novos sempre em `traduzirErro`.
