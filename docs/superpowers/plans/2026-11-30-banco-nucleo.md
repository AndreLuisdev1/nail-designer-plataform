# Banco do núcleo (Supabase): plano de execução

**Status em 06/12/2026:** executado; as migrações de `20261201000100_` a `20261201001000_` são o resultado. Os passos ficaram sem marcar. Este arquivo é o registro do que foi decidido, não o estado atual do banco. Diferenças que o código já tem: a tabela `expediente` foi trocada por `faixas_atendimento` (migração `20261202000100_`); o login da cliente é por e-mail e senha, não por código; a configuração do Supabase é `supabase/config.jsonc`, não `config.toml`; e o Apêndice A do `MODELAGEM-BANCO.md` foi retirado (as colunas estão em `supabase/migrations/20261201000200_tabelas.sql`). O estado atual está em `docs/product/MODELAGEM-BANCO.md`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Criar em `supabase/` o banco da primeira fatia (serviços, expediente, bloqueios, configuração, clientes, consentimentos, agendamentos, RLS e as RPCs de agendar e administrar), com testes pgTAP e de concorrência, rodando num Supabase local.

**Architecture:** Migrações SQL em `supabase/migrations/`, uma por responsabilidade. A lógica fica em funções `SECURITY DEFINER` no schema `private`; o schema `public` só tem envelopes `SECURITY INVOKER` de uma linha, tabelas com RLS e views `security_invoker`. A sobreposição de horários é impossível por `EXCLUDE`; as RPCs de agenda se enfileiram por advisory lock.

**Tech Stack:** PostgreSQL 17 (Supabase local via Docker), Supabase CLI (npm `supabase`), pgTAP (`supabase test db`), Node 22 com `pg` para o teste de concorrência, GitHub Actions.

**Spec:** `docs/product/MODELAGEM-BANCO.md` (o dono precisa colocar o arquivo ali antes de começar; as colunas e restrições de cada tabela estão no Apêndice A) e as decisões de 30/11/2026 em `DESIGN.md` seção 6.

## Escopo desta fatia

Entra: `configuracoes`, `categorias_servico`, `servicos`, `expediente`, `bloqueios`, `clientes`, `consentimentos`, `agendamentos`, `historico_status`, `private.admins`, as views `meus_agendamentos`, `agenda_admin` e `resumo_clientes`, e as RPCs abaixo.

Fica para as próximas fatias, e nada disso deve aparecer nas migrações desta: `cupons`, `cupom_servicos`, `solicitacoes` (cancelamento e reagendamento), `feedbacks`, `feedback_imagens`, `portfolio_itens`, Storage, Edge Functions, `pg_cron`, `private.tentativas_cupom`, `previa_preco`, `admin_dashboard`. Por isso `agendamentos` nasce sem `cupom_id` e `cupom_codigo` (a fatia de cupons os acrescenta com `alter table`), e `p_codigo_cupom` não existe nas funções. O enum `status_agendamento` já nasce completo (7 valores), para a fatia de reagendamento não precisar de `alter type`.

Fora deste plano, por serem outros subsistemas: o front da cliente (login por código na etapa "Seus dados", horários e confirmação pela API) e o painel da Rachel. Cada um terá o seu plano, depois que este estiver mesclado.

## Global Constraints

- Postgres 17. Nomes em português, `snake_case`, sem acento. Texto de erro no tom do DESIGN.md (sem "Ops", sem exclamação).
- Toda tabela do schema `public` tem RLS ligada, `revoke all` de `anon` e `authenticated` e grants explícitos. `alter default privileges ... revoke` para objetos futuros. Toda política tem `to anon` ou `to authenticated` e embrulha funções em `(select ...)`.
- `SECURITY DEFINER` só em `private`, sempre com `set search_path = ''` e nomes totalmente qualificados. `EXECUTE` revogado de `public` e concedido caso a caso. Em `public`, só envelopes `SECURITY INVOKER` que chamam a função de mesmo nome em `private`.
- O schema `private` não é exposto pela API (`[api] schemas = ["public"]`).
- Admin = linha em `private.admins` **e** sessão `aal2`: `(select private.eh_admin())`. Nunca claim em `user_metadata` nem em `app_metadata`.
- Cliente não escreve direto em `agendamentos`, `clientes`, `consentimentos`: só por RPC. Admin escreve direto só em `configuracoes` (colunas listadas), `categorias_servico`, `servicos`, `expediente` e `bloqueios`.
- Fuso: `timestamptz` para instantes; datas e horas locais só nas bordas (`p_data date` + `p_hora time` na entrada, `hora text 'HH:MM'` na saída), sempre com `at time zone 'America/Sao_Paulo'`. Nunca offset fixo.
- Erros de negócio: `SQLSTATE P0001`, `message` = código estável em maiúsculas, `detail` = frase pronta. Acesso negado: `42501` com `message = 'ACESSO_NEGADO'`.
- Coleta mínima: só nome, e-mail e celular. Celular só em dígitos, DDD + número, sem +55: `^[1-9][0-9]{9,10}$`.
- Versão dos documentos: `rascunho-2026-11-28` em `configuracoes.versao_termos` e `versao_privacidade`.
- Cada arquivo pgTAP roda numa transação com `rollback`, usa `select plan(n)` e `select * from finish()`, e não depende do `seed.sql` (cada teste monta o próprio catálogo). A suíte roda duas vezes, com o banco em `UTC` e em `Pacific/Kiritimati` (UTC+14), e deve dar o mesmo resultado.
- Nenhum segredo em migração ou no repositório. `seed.sql` e o schema `testes` só existem no banco local; nunca vão numa migração.
- Commits: Conventional Commits em português no imperativo, terminando com `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Branch `feat/banco-nucleo`, a partir da `main`. A `main` é protegida: tudo entra por PR.
- Toda dependência nova justificada no commit (ponytail).
- Ao fim de cada tarefa, atualizar `frontend/tests/README.md` (seção do banco) com o que o teste garante.

## Review Focus

1. **Cliente lendo ou alterando dado de outra:** por tabela, por view e por RPC com id alheio. Esperado: 0 linhas e `AGENDAMENTO_NAO_ENCONTRADO`, nunca erro que revele que o id existe. Teste: tarefa 7.
2. **Cadastro com metadados hostis** (`"admin": true`, `"role": "service_role"`, celular inválido, nome com 10 mil caracteres): o cadastro não cai e ninguém ganha privilégio. Teste: tarefa 3.
3. **Dois pedidos ao mesmo tempo** pelo mesmo horário, ou por horários que se tocam dentro dos 15 minutos de intervalo: só um confirma. Teste: tarefa 9.
4. **Banco em outro fuso** (`Pacific/Kiritimati`): mesma lista de horários, mesma "data de hoje". Teste: tarefa 4, nas duas execuções.
5. **Admin removida de `private.admins` com o JWT ainda válido, ou sem `aal2`:** perde o acesso na hora. Teste: tarefa 7.

---

### Task 1: Ambiente local, esqueleto e primeiro teste

**Files:**
- Create: `supabase/config.toml` (pelo `supabase init`, depois editado), `supabase/helpers-teste.sql`, `supabase/tests/000_ambiente.sql`
- Create: `frontend/scripts/db-test.mjs`
- Modify: `frontend/package.json` (scripts `db:start`, `db:reset`, `db:test`; devDependencies `supabase` e `pg`)

**Pré-requisito (feito pelo dono, não pelo agente):** Docker Desktop instalado e rodando. A máquina não tem Docker hoje. Sem ele, parar e avisar.

**Interfaces:**
- Produces: `npm run db:start`, `npm run db:reset` (recria o banco com migrações e `seed.sql` e reaplica `helpers-teste.sql`) e `npm run db:test [-- <arquivo.sql>]` (faz `db:reset`, depois roda `supabase test db` com `alter database postgres set timezone` em `UTC` e em `Pacific/Kiritimati`, e devolve o código de saída diferente de zero se qualquer uma falhar).
- Produces, em `supabase/helpers-teste.sql` (schema `testes`, só local): `testes.criar_usuaria(p_email text, p_nome text, p_celular text, p_aceita_termos boolean default true, p_confirmada boolean default true, p_metadados jsonb default null) returns uuid` (insere em `auth.users`; `p_confirmada` controla `email_confirmed_at`; os metadados de cadastro são `{nome, celular, aceite_termos}` e `p_metadados`, se informado, os substitui por inteiro); `testes.como(p_uid uuid, p_aal text default 'aal1') returns void` (faz `set local role authenticated` e grava `request.jwt.claims` com `sub` e `aal`); `testes.como_anon() returns void`; `testes.como_servico() returns void` (`service_role`); `testes.voltar() returns void` (`reset role`); `testes.proxima_data(p_dia_semana int, p_semanas int default 1) returns date` (data local de São Paulo, daquele dia da semana, a pelo menos `p_semanas` semanas de hoje); `testes.promover_admin(p_uid uuid) returns void`.

- [ ] **Step 1: Escrever o teste.** `supabase/tests/000_ambiente.sql` com `plan(2)`: `pass('o pgTAP roda no Supabase local')` e `has_schema('testes')` (o schema dos helpers; antes de existir o `helpers-teste.sql`, o segundo falha).
- [ ] **Step 2: Subir o ambiente.** `npx supabase init` na raiz (cria `supabase/`), instalar `supabase` e `pg` como devDependencies de `frontend/`, escrever os scripts. Rodar `npm run db:start` e confirmar que `npx supabase --workdir .. status` mostra a API e o banco no ar.
- [ ] **Step 3: Rodar o teste e ver falhar.** Run: `npm run db:test -- ../supabase/tests/010_estrutura.sql`. Expected: `has_schema('testes')` falhando (os helpers ainda não existem) e código de saída 1.
- [ ] **Step 4: Ajustar `supabase/config.toml`.** `[api] schemas = ["public"]`; `[auth] enable_signup = true`, `enable_anonymous_sign_ins = false`; `[auth.email] enable_confirmations = true`, `otp_length = 6`, `otp_expiry = 600`; `[auth.mfa.totp] enroll_enabled = true`, `verify_enabled = true`; `[realtime] enabled = false`. Escrever o `helpers-teste.sql` (assinaturas acima) e o `db-test.mjs`. Rodar `npm run db:test` de novo. Expected: 2 testes passando nas duas execuções de fuso.
- [ ] **Step 5: Commit.** `chore(banco): inicia o Supabase local e a rotina de testes`. Os testes passam.

---

### Task 2: Extensões, schema `private` e tipos

**Files:**
- Create: `supabase/migrations/20261201000100_extensoes_e_tipos.sql`
- Test: `supabase/tests/010_estrutura.sql` (criar)

**Interfaces:**
- Produces: extensão `btree_gist`; schema `private` (sem `USAGE` para `anon`/`authenticated` por padrão; as tarefas seguintes concedem o que precisarem); enums `status_agendamento` (`confirmado`, `reagendamento_pendente`, `concluido`, `faltou`, `cancelado`, `reagendado`, `recusado`), `origem_agendamento` (`site`, `manual`), `origem_cliente` (`cadastro`, `manual`), `tipo_consentimento` (`termos_uso`, `politica_privacidade`, `promocoes_email`); tipo range `faixa_horario` sobre `time`; `private.fuso() returns text` (`'America/Sao_Paulo'`), `private.hoje() returns date` (hoje no fuso), `private.chave_agenda() returns bigint` (constante usada pelo advisory lock).

- [ ] **Step 1: Teste.** `010_estrutura.sql`, `plan(9)`: `has_schema('private')`, `has_extension('btree_gist')`, `schema_privilege_is('private', 'anon', 'CREATE', false)`, `has_type` dos 4 enums, `enum_has_labels('status_agendamento', array[...7 valores na ordem acima])` e `is(private.hoje(), (now() at time zone 'America/Sao_Paulo')::date)`.
- [ ] **Step 2: Rodar e ver falhar.** `npm run db:test -- ../supabase/tests/010_estrutura.sql`. Expected: falha.
- [ ] **Step 3: Escrever a migração** com `alter default privileges ... revoke all on tables, sequences, functions from anon, authenticated` (como `postgres`) e as definições acima.
- [ ] **Step 4: Rodar.** Expected: 9 testes passando nas duas execuções de fuso.
- [ ] **Step 5: Commit.** `feat(banco): extensões, schema private e tipos`.

---

### Task 3: Tabelas, restrições, triggers e cadastro automático

**Files:**
- Create: `supabase/migrations/20261201000200_tabelas.sql`, `supabase/migrations/20261201000300_constraints_indices.sql`, `supabase/migrations/20261201000400_triggers.sql`
- Test: `supabase/tests/020_cadastro_e_agenda.sql`

**Interfaces:**
- Consumes: tipos e funções da tarefa 2.
- Produces: as tabelas do escopo, **exatamente** como o Apêndice A do spec (colunas, tipos, padrões, `check`s, FKs e comentários), exceto as colunas de cupom em `agendamentos`; `alter table ... enable row level security` em todas elas, **sem política nenhuma** (nega tudo; as políticas vêm na tarefa 7, e assim nunca existe tabela de `public` sem RLS); `configuracoes` com a linha única já inserida na própria migração (com `max_tentativas_cupom_hora` e `moderacao_previa_feedback = true`, esta última por decisão de 30/11, e sem efeito até as fatias de cupom e feedback). A `EXCLUDE agendamentos_sem_sobreposicao`, os únicos parciais (um `confirmado` e um `reagendamento_pendente` por `grupo_id`) e os índices da seção 19. Triggers: `agendamentos_derivados` (BEFORE: `grupo_id` padrão = `id`; `fim = inicio + duracao_min`; `fim_com_intervalo = fim + intervalo_min`), `agendamentos_historico` (AFTER: linha em `historico_status`, motivo vindo de `app.motivo_status`), `*_atualizado_em`, `ao_criar_usuario` e `ao_atualizar_email` em `auth.users`, `clientes_desvinculado`.
- `ao_criar_usuario` lê `raw_user_meta_data` saneado: só as chaves `nome` e `celular`; `nome` cortado em 80 caracteres e descartado se tiver menos de 2; `celular` normalizado e descartado se não casar com a regra; ignora login anônimo; **nunca** levanta exceção. Os aceites (`aceite_termos`, `aceite_promocoes`) gravam em `consentimentos` com a versão vigente. O papel e a flag de admin nunca vêm dos metadados.

- [ ] **Step 1: Teste.** `020_cadastro_e_agenda.sql`, com `plan(n)` igual ao número de asserções abaixo:
  - `throws_ok` ao inserir agendamento `confirmado` sobreposto a outro de outro grupo (`23P01`); `lives_ok` ao encostar fora do intervalo de 15 min; `lives_ok` para um `reagendamento_pendente` do mesmo `grupo_id` sobrepondo o original.
  - `throws_ok` de dois `confirmado` no mesmo grupo (`23505`).
  - `throws_ok` de duas janelas de expediente sobrepostas no mesmo dia (`23P01`); `lives_ok` de pausa de almoço (duas janelas).
  - `throws_ok` de celular com 9 dígitos e de celular com `+55`; `throws_ok` de `valor_final` maior que `preco` (desconto > preço).
  - Cadastro: criar usuária com `testes.criar_usuaria` gera 1 linha em `clientes` com `origem = 'cadastro'`; criar (com `p_metadados`) com `{"nome":"A","celular":"123","admin":true,"role":"service_role","aceite_termos":true}` não levanta erro, deixa `nome`/`celular` nulos e não cria linha em `private.admins` (Review Focus 2); `aceite_termos` grava 2 linhas em `consentimentos` (`termos_uso` e `politica_privacidade`, com `versao_documento = 'rascunho-2026-11-28'`).
  - `historico_status` ganha uma linha ao mudar o status.
- [ ] **Step 2: Rodar e ver falhar.** `npm run db:test -- ../supabase/tests/020_cadastro_e_agenda.sql`. Expected: falha (tabelas não existem).
- [ ] **Step 3: Escrever as três migrações.** `timestamptz + interval` é `STABLE`, por isso `fim` e `fim_com_intervalo` são preenchidos por trigger e não por coluna gerada; `valor_final_centavos` é coluna gerada. O primeiro nome (`private.primeiro_nome(text)`, só para a fatia de feedback) fica de fora.
- [ ] **Step 4: Rodar.** Expected: todos os testes do arquivo passando nas duas execuções.
- [ ] **Step 5: Commit.** `feat(banco): tabelas, restrições, triggers e cadastro automático`.

---

### Task 4: Horários disponíveis

**Files:**
- Create: `supabase/migrations/20261201000500_horarios.sql`
- Test: `supabase/tests/030_horarios.sql`

**Interfaces:**
- Consumes: tabelas e `private.hoje()`.
- Produces: `private.slots_livres(p_servico_id uuid, p_de date, p_ate date) returns table(data date, hora time, inicio timestamptz)`; `private.ultimo_dia_aberto() returns date` (o N-ésimo dia **corrido**, N = `configuracoes.dias_abertos`, contando hoje, decisão de 30/11); `public.horarios_disponiveis(p_servico_id uuid, p_de date default null, p_ate date default null) returns table(data date, hora text, inicio timestamptz)`, para `anon` e `authenticated`.
- Regras: inícios de `passo_min` em `passo_min` dentro de cada janela do expediente, enquanto `início + duração <= fim da janela`; descarta `início < now() + antecedencia_min`; descarta os que tocam bloqueio `[ini, ini + dur)`; descarta os que colidem com quem ocupa a agenda (`confirmado`, `reagendamento_pendente`, `concluido`): `[ini, ini + dur + intervalo)` com `[a.inicio, a.fim_com_intervalo)`. Serviço inativo ou inexistente devolve 0 linhas. `p_de` e `p_ate` são cortados ao intervalo `[hoje, ultimo_dia_aberto]`. O retorno nunca traz dado pessoal.

- [ ] **Step 1: Teste.** `030_horarios.sql`: portar os casos de `horariosLivres` e `proximosDias` de `frontend/app/features/agendamento/lib/agenda.test.ts` (cada `it` vira uma asserção `is` sobre a lista de `hora` ou de `data`), com o expediente e o serviço montados no próprio teste. Casos extras:
  - bloqueio tirando só a faixa tocada; agendamento de outra pessoa tirando o horário e o intervalo de 15 min dos dois lados;
  - serviço inativo devolve 0 linhas; `p_ate` além do horizonte é cortado; hora no retorno é `'HH:MM'` sem segundos;
  - com o banco em `Pacific/Kiritimati` a lista é idêntica (Review Focus 4: a suíte inteira roda nos dois fusos).
- [ ] **Step 2: Rodar e ver falhar.** `npm run db:test -- ../supabase/tests/030_horarios.sql`. Expected: falha.
- [ ] **Step 3: Implementar** as três funções. O envelope em `public` tem uma linha e `grant execute ... to anon, authenticated`.
- [ ] **Step 4: Rodar.** Expected: passam nas duas execuções.
- [ ] **Step 5: Commit.** `feat(banco): horários disponíveis`.

---

### Task 5: Agendar (cliente)

**Files:**
- Create: `supabase/migrations/20261201000600_agendar.sql`
- Test: `supabase/tests/040_agendar.sql`

**Interfaces:**
- Consumes: `private.slots_livres`, `private.meu_cliente_id()` (definida nesta tarefa: `select id from public.clientes where user_id = (select auth.uid())`).
- Produces: `public.criar_agendamento(p_servico_id uuid, p_data date, p_hora time) returns public.agendamentos`, para `authenticated`.
- Passos da função, nesta ordem, com `pg_advisory_xact_lock(private.chave_agenda())` logo no início: sessão autenticada; ficha completa; e-mail confirmado; aceite das versões vigentes; serviço ativo; limite de futuros; horário em `slots_livres`; insert com fotografia de preço, duração, intervalo e prazo (`configuracoes.prazo_cancelamento_horas`); `exclusion_violation` vira `HORARIO_INDISPONIVEL`. Nasce `confirmado`, `origem = 'site'`.

| código | detalhe |
|---|---|
| `NAO_AUTENTICADA` | Entre com o código enviado ao seu e-mail para agendar. |
| `DADOS_INCOMPLETOS` | Informe nome e celular com DDD para agendar. |
| `EMAIL_NAO_CONFIRMADO` | Confirme seu e-mail com o código que enviamos. |
| `ACEITE_PENDENTE` | Aceite os termos de uso e a política de privacidade para continuar. |
| `SERVICO_INDISPONIVEL` | Esse serviço não está disponível. Escolha outro. |
| `LIMITE_AGENDAMENTOS` | Você já tem `N` horários marcados. Fale com a Rachel para marcar mais. (`N` = `max_agendamentos_futuros`) |
| `HORARIO_INDISPONIVEL` | Esse horário acabou de ser reservado. Escolha outro abaixo. |

- [ ] **Step 1: Teste.** `040_agendar.sql`, com `plan(n)` igual ao número de asserções: um `throws_ok` por linha da tabela (com `message` e `detail` exatos); hora com segundos e hora fora da grade de 30 min dão `HORARIO_INDISPONIVEL`; data fora do horizonte também; sucesso devolve `status = 'confirmado'`, `preco_centavos` igual ao do serviço e `prazo_cancelamento_horas = 48`; mudar o preço do serviço depois não muda o agendamento já feito; `anon` chamando a função recebe `42501`. `NAO_AUTENTICADA` é testado como `authenticated` com `request.jwt.claims = '{"role":"authenticated"}'` (sem `sub`), montado no próprio teste.
- [ ] **Step 2: Rodar e ver falhar.** `npm run db:test -- ../supabase/tests/040_agendar.sql`. Expected: falha.
- [ ] **Step 3: Implementar** `meu_cliente_id`, `criar_agendamento` em `private` e o envelope em `public`.
- [ ] **Step 4: Rodar.** Expected: passam nas duas execuções.
- [ ] **Step 5: Commit.** `feat(banco): criar_agendamento`.

---

### Task 6: Dados e consentimento da cliente, LGPD

**Files:**
- Create: `supabase/migrations/20261201000700_cliente.sql`
- Test: `supabase/tests/050_cliente_lgpd.sql`

**Interfaces:**
- Produces, em `public` (para `authenticated`, salvo indicação): `aceitar_termos_vigentes() returns boolean` (idempotente); `definir_consentimento_promocoes(p_concedido boolean) returns public.consentimentos` (nova linha no histórico, nunca update); `atualizar_meus_dados(p_nome text, p_celular text) returns public.clientes` (valida e normaliza; e-mail não muda aqui); `exportar_meus_dados() returns jsonb` com as chaves `cliente`, `conta`, `consentimentos`, `agendamentos`; `anonimizar_conta(p_user_id uuid) returns jsonb` **só para `service_role`**, devolvendo `{"caminhos_imagens": []}` nesta fatia.
- `anonimizar_conta`: zera `nome`, `email`, `celular`, `user_id`, marca `anonimizado_em`, cancela os agendamentos futuros `confirmado` com motivo "conta excluída" e mantém os passados (data, serviço, valor).

- [ ] **Step 1: Teste.** `050_cliente_lgpd.sql`: `definir_consentimento_promocoes(true)` e depois `(false)` deixam 2 linhas, a mais recente vale; `UPDATE` direto em `consentimentos` por `authenticated` falha; `atualizar_meus_dados` com celular inválido dá `P0001`; `exportar_meus_dados` traz só os dados da própria; `anonimizar_conta` chamada por `authenticated` dá `42501`; depois dela a ficha tem os quatro campos nulos, os futuros estão `cancelado`, os passados intactos, e o `meu_cliente_id()` de um JWT ainda vivo devolve `NULL`.
- [ ] **Step 2: Rodar e ver falhar.** `npm run db:test -- ../supabase/tests/050_cliente_lgpd.sql`. Expected: falha.
- [ ] **Step 3: Implementar** as funções e envelopes.
- [ ] **Step 4: Rodar.** Expected: passam.
- [ ] **Step 5: Commit.** `feat(banco): dados, consentimento e anonimização da cliente`.

---

### Task 7: RLS, views e administração de acesso

**Files:**
- Create: `supabase/migrations/20261201000800_rls_e_views.sql`
- Test: `supabase/tests/060_rls.sql`

**Interfaces:**
- Produces: `private.admins(user_id uuid pk references auth.users on delete cascade, criado_em)`; `private.eh_admin() returns boolean` (linha em `private.admins` **e** `auth.jwt() ->> 'aal' = 'aal2'`); as políticas da seção 7 do spec para as tabelas desta fatia; views `public.meus_agendamentos`, `public.agenda_admin`, `public.resumo_clientes`, todas `security_invoker = true`, só para `authenticated`.
- Colunas: `meus_agendamentos` = `id, servico_nome, inicio, fim, status, preco_centavos, desconto_centavos, valor_final_centavos, prazo_limite` (`prazo_limite = inicio - prazo_cancelamento_horas`); `agenda_admin` = `id, inicio, fim, status, origem, servico_id, servico_nome, cliente_id, cliente_nome, cliente_celular, cliente_email, preco_centavos, valor_final_centavos`; `resumo_clientes` = `cliente_id, nome, email, celular, origem, total_agendamentos, ultimo_agendamento`.

- [ ] **Step 1: Teste.** `060_rls.sql`, uma asserção por célula da tabela da seção 7 (anon, cliente, admin × cada tabela). Em especial:
  - com duas clientes A e B e um agendamento de cada, A vê 1 linha em `agendamentos`, `meus_agendamentos`, `agenda_admin` e `clientes`, nunca a de B (Review Focus 1);
  - `INSERT`, `UPDATE` e `DELETE` direto em `agendamentos`, `clientes` e `consentimentos` por `authenticated` falham;
  - `bloqueios` devolve 0 linhas para cliente e para `anon`;
  - `anon` só enxerga serviços ativos;
  - admin com `aal1` vê o mesmo que uma cliente; com `aal2` vê tudo (Review Focus 5);
  - depois de `delete from private.admins`, o mesmo JWT `aal2` perde o acesso na hora (Review Focus 5);
  - cliente tentando `update configuracoes` não altera nada (a RLS filtra);
  - `select has_table_privilege('anon', 'public.agendamentos', 'select')` é falso.
- [ ] **Step 2: Rodar e ver falhar.** `npm run db:test -- ../supabase/tests/060_rls.sql`. Expected: falha.
- [ ] **Step 3: Implementar** RLS, políticas, grants e views. Funções de política embrulhadas em `(select ...)`.
- [ ] **Step 4: Rodar.** Expected: passam nas duas execuções.
- [ ] **Step 5: Commit.** `feat(banco): RLS, views e acesso da administradora`.

---

### Task 8: RPCs da administradora

**Files:**
- Create: `supabase/migrations/20261201000900_admin.sql`
- Test: `supabase/tests/070_admin.sql`

**Interfaces:**
- Consumes: `private.eh_admin()`. A admin pode passar por cima de expediente, antecedência e bloqueio (por isso estas funções não usam `slots_livres`), nunca da sobreposição (a `EXCLUDE` barra).
- Produces, em `public`, para `authenticated`, com `ACESSO_NEGADO` (`42501`) se `not private.eh_admin()`:
  - `admin_criar_agendamento(p_servico_id uuid, p_data date, p_hora time, p_cliente_id uuid default null, p_nome text default null, p_celular text default null, p_email text default null, p_preco_centavos int default null) returns public.agendamentos`. Cliente existente **ou** ficha manual nova (`origem = 'manual'`, exige nome); `origem = 'manual'` no agendamento; `p_preco_centavos` substitui o preço do serviço. Sobreposição dá `HORARIO_INDISPONIVEL`.
  - `admin_alterar_status(p_agendamento_id uuid, p_status public.status_agendamento, p_motivo text default null) returns public.agendamentos`. Transições permitidas **nesta fatia**: `confirmado → cancelado | concluido | faltou`; `concluido ↔ faltou`; `concluido | faltou → confirmado`; `cancelado → confirmado` (se o horário ainda estiver livre). `concluido` e `faltou` só depois do início. Outra transição dá `TRANSICAO_INVALIDA` ("Esse status não pode ser escolhido agora."). O motivo vai para `app.motivo_status` e cai no `historico_status`.
  - `admin_atualizar_cliente_manual(p_cliente_id uuid, p_nome text, p_celular text, p_email text) returns public.clientes` (só fichas `origem = 'manual'`).
  - `admin_vincular_cliente(p_cliente_manual_id uuid, p_cliente_conta_id uuid) returns void` (move os agendamentos da ficha manual para a conta e apaga a ficha manual; nunca automático por e-mail).

- [ ] **Step 1: Teste.** `070_admin.sql`: cliente comum chamando cada função recebe `42501`; admin `aal1` também; criar agendamento manual com ficha nova e com preço combinado; sobreposição dá `HORARIO_INDISPONIVEL`; `concluido` antes do início dá `TRANSICAO_INVALIDA`; `cancelado → confirmado` falha se o horário foi ocupado nesse meio tempo; cada mudança deixa uma linha em `historico_status` com o motivo; vincular ficha manual move 2 agendamentos e some a ficha.
- [ ] **Step 2: Rodar e ver falhar.** `npm run db:test -- ../supabase/tests/070_admin.sql`. Expected: falha.
- [ ] **Step 3: Implementar** as quatro funções em `private` e os envelopes.
- [ ] **Step 4: Rodar.** Expected: passam.
- [ ] **Step 5: Commit.** `feat(banco): RPCs da administradora`.

---

### Task 9: Concorrência real

**Files:**
- Create: `supabase/tests/concorrencia/concorrencia.mjs`
- Modify: `frontend/package.json` (script `db:concorrencia`)

**Interfaces:**
- Consumes: `criar_agendamento`, a `EXCLUDE`, `testes.criar_usuaria` e o banco local em `127.0.0.1:54322` (usuário `postgres`, senha local do Supabase).
- Produces: `npm run db:concorrencia`, que sai com código 1 se algum caso falhar.

- [ ] **Step 1: Escrever o script.** Duas conexões `pg` simultâneas; a primeira abre a transação, chama `criar_agendamento` e segura 2 s antes de `commit`, a segunda dispara a mesma chamada nesse intervalo. Casos, cada um com **exatamente 1** `confirmado` ao final (Review Focus 3): (1) mesmo horário; (2) horários sobrepostos; (3) segundo pedido começando 10 min depois do fim do primeiro (dentro do intervalo de 15 min); (4) `insert` direto em `agendamentos` em duas sessões, sem a RPC e sem o advisory lock, em que a segunda recebe `23P01`. O script cria a própria massa e a apaga no fim.
- [ ] **Step 2: Rodar contra um banco sem a `EXCLUDE`.** Apagar a constraint no banco local e rodar. Expected: o caso 4 falha (2 linhas), provando que o teste detecta o problema. Recriar o banco com `npm run db:reset`.
- [ ] **Step 3: Rodar de verdade.** `npm run db:concorrencia`. Expected: 4 casos passando.
- [ ] **Step 4: Commit.** `test(banco): corrida real entre duas sessões`.

---

### Task 10: Seed local, CI e documentação

**Files:**
- Create: `supabase/seed.sql`
- Modify: `.github/workflows/ci.yml` (job novo `banco`), `DESIGN.md`, `frontend/tests/README.md`

**Interfaces:**
- Produces: `seed.sql` (só ambiente local) com as 3 categorias (Alongamento, Esmaltação, Cuidados), os 6 serviços de `frontend/app/data/servicos.ts` (`id` do front vira `slug`; `preco` já está em centavos) e o expediente de `frontend/app/data/agenda-exemplo.ts` (ter a sex 09:00-12:00 e 13:00-19:00; sáb 08:00-14:00); job `banco` no CI.

- [ ] **Step 1: Escrever o `seed.sql`** e conferir com `npm run db:reset` que os 6 serviços e as 9 janelas de expediente existem (`select count(*)`): 4 dias com duas janelas e o sábado com uma.
- [ ] **Step 2: Job `banco` no CI.** Usa `supabase/setup-cli` fixado por versão e `npm ci` em `frontend/`; roda `npm run db:start`, `npm run db:test` e `npm run db:concorrencia`; roda em PR e em push na `main`. **Não** entra nas verificações obrigatórias da `main` até estar estável (perguntar ao dono antes de mexer na proteção de branch). Fixar as versões das ações como as do job `verificar`.
- [ ] **Step 3: Documentação.** DESIGN.md seção 6 troca "ainda não existe" por onde está o banco e como rodar os testes; seção 9 tira a pendência das migrações do núcleo e acrescenta "fatias seguintes: cancelamento e reagendamento, cupons, feedback e portfólio, dashboard; front da cliente; painel da Rachel". O `frontend/tests/README.md` ganha a seção do banco, com cada arquivo pgTAP e o script de concorrência.
- [ ] **Step 4: Verificação final.** `npm run db:test` e `npm run db:concorrencia` verdes localmente; `npm run lint`, `npm run typecheck` e `npm test` em `frontend/` continuam verdes (nada do front mudou além do `package.json`).
- [ ] **Step 5: Commit.** `feat(banco): seed local, CI e documentação`.

---

## Auto-revisão

- **Cobertura do spec (escopo desta fatia):** RF-12 (tarefas 4, 5, 9), RF-13 (view `meus_agendamentos`, tarefa 7), RF-16 parcial (tarefa 6; a Edge Function `excluir-conta` fica para a fatia de Storage), RF-20/21 (tabelas e `slots_livres`), RF-22 (RLS de `servicos`), RF-23/27 (tarefas 7 e 8), RNF-01/02/03/05/22 (tarefas 3, 4, 7). RF-14, RF-24, RF-25, RF-15, RF-28, RF-29, RF-30 e RNF-10 ficam para as próximas fatias, como declarado em "Escopo".
- **Consistência de nomes:** `private.eh_admin`, `private.meu_cliente_id`, `private.slots_livres`, `private.hoje`, `private.chave_agenda` e os helpers `testes.*` usam as mesmas assinaturas em todas as tarefas.
- **Decisões de 30/11 aplicadas:** `ultimo_dia_aberto` em dias corridos; `moderacao_previa_feedback = true` na linha de `configuracoes`; limite de 3 horários futuros; prazo de 48 h; cadastro por código de e-mail (só configuração em `config.toml`; o fluxo no front é outro plano).
- **Risco declarado:** o spec descreve as migrações mas o SQL nunca chegou; as tarefas 2 a 8 escrevem o SQL a partir da descrição e do Apêndice A. O que o spec marca como "não verificado" (pg_cron, permissões em `storage.objects`) está fora desta fatia.
