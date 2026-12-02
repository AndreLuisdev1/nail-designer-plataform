# Modelagem do banco — Agenda da Rachel

> Versão 1 (revisada), 29/11/2026 (horário de Brasília). Alvo: **Supabase com PostgreSQL 17**
> (Postgres + RLS + Auth + Storage + Edge Functions + Cron). Sem servidor próprio: o site Nuxt
> estático fala com o Supabase pela Data API (tabelas com RLS e RPCs).
> Tudo aqui foi **executado e testado** num PostgreSQL 17.12 local com um stub do Supabase
> (197 asserções pgTAP + 5 corridas reais entre duas sessões, todas passando). O que não pude
> confirmar está marcado como **não verificado**.

Arquivos desta pasta:

| arquivo | o que é |
|---|---|
| `MODELAGEM-BANCO.md` | este documento |
| `supabase/migrations/*.sql` | 9 migrações, na ordem de aplicação (padrão `supabase/migrations`) |
| `supabase/seed.sql` | dados de exemplo do front (só ambiente local) |
| `supabase/tests/*.sql` | testes pgTAP (rodam com `supabase test db` ou `pg_prove`) |
| `testes-locais/` | stub do Supabase, scripts `aplicar.sh`, `testar.sh`, `concorrencia.sh`, `desempenho.sql` e as saídas em `saida/` |
| `agenda-repository.ts` | interface `AgendaRepository` alinhada aos tipos atuais do front |

---

## 1. Visão geral e princípios

1. **O banco é a última linha de defesa.** Toda regra que protege dado ou agenda vale no
   servidor: constraint, RLS ou função. O front só melhora a experiência.
2. **Três camadas**: (a) constraints (a sobreposição de horários é impossível por `EXCLUDE`);
   (b) RLS em todas as tabelas do schema `public`; (c) RPCs para tudo que muda agenda,
   dados pessoais ou consentimento.
3. **Cliente não escreve direto em tabela sensível.** `agendamentos`, `solicitacoes`,
   `clientes`, `consentimentos` e `feedbacks` não têm INSERT/UPDATE para `authenticated`; só
   RPCs. A admin escreve direto apenas em tabelas de cadastro (serviços, expediente,
   bloqueios, cupons, portfólio, configuração, moderação), sempre via política com MFA.
4. **Admin = linha em `private.admins` + sessão `aal2`** (TOTP concluído). Remover a linha corta
   o acesso na hora, sem esperar o JWT vencer (testado).
5. **SECURITY DEFINER fora do schema exposto.** A doc do Supabase recomenda não criar funções
   DEFINER em schema exposto. Por isso a lógica fica em `private.*` (DEFINER,
   `search_path = ''`) e o `public` só tem "envelopes" SQL `SECURITY INVOKER` de uma linha.
   EXECUTE é revogado de PUBLIC e concedido caso a caso.
6. **Fotografia do preço no agendamento.** Preço, duração, intervalo, cupom, desconto e prazo
   de cancelamento são copiados para a linha do agendamento. Mudar o catálogo ou as regras
   não altera o passado (RF-20, RF-30).
7. **Fuso único `America/Sao_Paulo`** (RNF-22): instantes em `timestamptz`; datas e horas
   locais só nas bordas (entrada `p_data` + `p_hora`, saída `hora 'HH:MM'`), sempre com
   `at time zone 'America/Sao_Paulo'`, nunca com offset fixo. Os testes rodam com a sessão em
   `UTC` e em `Pacific/Kiritimati` (UTC+14) e dão o mesmo resultado.
8. **Nomes em português, snake_case, sem acento**, como o resto do projeto.
9. **Coleta mínima** (RNF-04): nome, e-mail e celular. Nada além disso é guardado sobre a cliente.

---

## 2. Diagrama entidade-relacionamento

```mermaid
erDiagram
  AUTH_USERS ||--o| CLIENTES : "user_id (on delete set null)"
  AUTH_USERS ||--o| ADMINS : "private.admins"
  CATEGORIAS_SERVICO ||--o{ SERVICOS : categoria_id
  CLIENTES ||--o{ AGENDAMENTOS : cliente_id
  SERVICOS ||--o{ AGENDAMENTOS : servico_id
  CUPONS ||--o{ AGENDAMENTOS : "cupom_id (fotografia do código)"
  CUPONS ||--o{ CUPOM_SERVICOS : ""
  SERVICOS ||--o{ CUPOM_SERVICOS : ""
  AGENDAMENTOS ||--o| AGENDAMENTOS : "substitui_id (reagendamento)"
  AGENDAMENTOS ||--o{ SOLICITACOES : agendamento_id
  AGENDAMENTOS ||--o| SOLICITACOES : "novo_agendamento_id"
  CLIENTES ||--o{ SOLICITACOES : cliente_id
  AGENDAMENTOS ||--o{ HISTORICO_STATUS : agendamento_id
  AGENDAMENTOS ||--o| FEEDBACKS : "agendamento_id (único)"
  CLIENTES ||--o{ FEEDBACKS : cliente_id
  FEEDBACKS ||--o{ FEEDBACK_IMAGENS : "até 2"
  CLIENTES ||--o{ CONSENTIMENTOS : "histórico (append-only)"

  CONFIGURACOES { boolean id PK "linha única" smallint intervalo_min smallint passo_min int antecedencia_min smallint dias_abertos smallint prazo_cancelamento_horas smallint max_agendamentos_futuros }
  CATEGORIAS_SERVICO { smallint id PK text nome UK smallint ordem }
  SERVICOS { uuid id PK text slug UK text nome text nome_curto int duracao_min int preco_centavos bool ativo }
  EXPEDIENTE { bigint id PK smallint dia_semana time hora_inicio time hora_fim }
  BLOQUEIOS { uuid id PK timestamptz inicio timestamptz fim text motivo }
  CLIENTES { uuid id PK uuid user_id UK origem_cliente origem text nome text email text celular timestamptz anonimizado_em }
  CONSENTIMENTOS { bigint id PK uuid cliente_id FK tipo_consentimento tipo bool concedido text versao_documento timestamptz registrado_em }
  CUPONS { uuid id PK tipo_desconto tipo text codigo UK smallint percentual int valor_centavos date valido_de date valido_ate int limite_total int limite_por_cliente }
  CUPOM_SERVICOS { uuid cupom_id PK uuid servico_id PK }
  AGENDAMENTOS { uuid id PK uuid grupo_id uuid substitui_id FK uuid cliente_id FK uuid servico_id FK timestamptz inicio timestamptz fim timestamptz fim_com_intervalo status_agendamento status origem_agendamento origem int preco_centavos int desconto_centavos int valor_final_centavos "gerada" smallint prazo_cancelamento_horas }
  SOLICITACOES { uuid id PK tipo_solicitacao tipo uuid agendamento_id FK uuid novo_agendamento_id FK status_solicitacao status text motivo_cliente text resposta_admin }
  HISTORICO_STATUS { bigint id PK uuid agendamento_id FK status_agendamento status_anterior status_agendamento status_novo uuid alterado_por text motivo }
  FEEDBACKS { uuid id PK uuid agendamento_id UK smallint nota text comentario bool autoriza_publicacao moderacao_feedback moderacao text nome_publico }
  FEEDBACK_IMAGENS { uuid id PK uuid feedback_id FK smallint ordem text caminho UK }
  PORTFOLIO_ITENS { uuid id PK text titulo text categoria text caminho_imagem UK text texto_alternativo bool publicado }
```

Tabelas privadas (fora da Data API): `private.admins` (quem é admin) e
`private.tentativas_cupom` (anti-adivinhação de cupom).

---

## 3. Enums

| enum | valores | por quê |
|---|---|---|
| `status_agendamento` | `confirmado`, `reagendamento_pendente`, `concluido`, `faltou`, `cancelado`, `reagendado`, `recusado` | máquina de estados (seção 5). `reagendado` = horário original substituído; `recusado` = novo horário de um reagendamento negado/expirado |
| `origem_agendamento` | `site`, `manual` | RF-23 (agendamento manual) |
| `origem_cliente` | `cadastro`, `manual` | ficha criada pelo Auth ou pela admin |
| `tipo_solicitacao` | `cancelamento`, `reagendamento` | RF-14 |
| `status_solicitacao` | `pendente`, `aprovada`, `recusada`, `expirada` | RF-25; `expirada` quando o horário chega sem resposta |
| `tipo_consentimento` | `termos_uso`, `politica_privacidade`, `promocoes_email` | RF-10, RNF-05 |
| `tipo_desconto` | `cupom`, `promocao` | RF-24 (código digitado × automático) |
| `moderacao_feedback` | `pendente`, `aprovado`, `oculto` | RF-28 e a pergunta em aberto sobre moderação prévia |

Categorias de serviço e de portfólio **não** são enum (a Rachel muda sem migração).
`faixa_horario` é um tipo range sobre `time`, usado só na constraint do expediente.

---

## 4. Tabelas (resumo semântico)

O dicionário completo (todas as colunas, tipos, padrões e constraints, gerado do banco
testado) está no **Apêndice A**. Aqui, o papel de cada tabela e as regras que não cabem num
tipo de coluna:

- **`configuracoes`** — linha única (`id boolean check (id)`), criada na migração 0007.
  `intervalo_min` 15, `passo_min` 30, `antecedencia_min` 120, `dias_abertos` 30 (dias **com
  expediente**, contando hoje, igual a `proximosDias(..., true)`), `prazo_cancelamento_horas`
  48, `max_agendamentos_futuros` 3, `max_tentativas_cupom_hora` 10,
  `moderacao_previa_feedback` false (publicação imediata, como está hoje),
  `versao_termos`/`versao_privacidade` (mudar a versão exige novo aceite).
- **`categorias_servico`**, **`servicos`** — catálogo (RF-01, RF-22). `slug` é o `id` atual do
  front (`gel`, `fibra`…), usado em URLs (`?servico=gel`). Desativar = `ativo = false`;
  apagar serviço com histórico é impedido (FK `restrict`).
- **`expediente`** — janelas semanais (`dia_semana` 0 = domingo). Pausa de almoço = duas
  janelas. Janelas do mesmo dia não podem se sobrepor (`EXCLUDE` com `faixa_horario`).
- **`bloqueios`** — períodos `[inicio, fim)` em `timestamptz` (férias, feriado, compromisso).
  Só a admin lê (o motivo é privado).
- **`clientes`** — uma linha por pessoa atendida. Com conta (`user_id` preenchido, criada pelo
  trigger do Auth) **ou** manual (`origem = 'manual'`, sem conta, criada pela admin).
  `celular` normalizado: só dígitos, DDD + número, sem +55. Ao excluir a conta, a linha vira
  anônima (nome/e-mail/celular nulos, `anonimizado_em`) para os agendamentos continuarem
  apontando para algo e o faturamento se manter.
- **`consentimentos`** — **histórico só de inserção** (nunca update): cada aceite ou revogação
  é uma linha com data/hora e versão do documento. O estado atual é a linha mais recente
  por tipo (RNF-05, RF-10).
- **`cupons`** + **`cupom_servicos`** — `tipo = 'cupom'` tem `codigo` (maiúsculas,
  `[A-Z0-9_-]{3,30}`); `tipo = 'promocao'` não tem código e é aplicado sozinho. Desconto em
  `percentual` **ou** `valor_centavos` (nunca os dois). Validade por data local; `todos_servicos`
  ou lista em `cupom_servicos`; `limite_total` e `limite_por_cliente`.
- **`agendamentos`** — coração do modelo. `inicio` + `duracao_min` + `intervalo_min`
  (fotografados) → `fim` e `fim_com_intervalo` (preenchidos por trigger: `timestamptz +
  interval` é STABLE e não pode ser coluna gerada). `grupo_id` liga o original e o novo
  horário de um reagendamento. `valor_final_centavos` é coluna gerada
  (`preco - desconto`).
- **`solicitacoes`** — pedidos da cliente (RF-14). No reagendamento aponta para o novo
  agendamento (`novo_agendamento_id`). No máximo um pedido pendente por agendamento.
- **`historico_status`** — trilha de auditoria de cada mudança de status (quem, quando, motivo).
- **`feedbacks`** + **`feedback_imagens`** — um por agendamento concluído; `nome_publico` =
  primeiro nome calculado no servidor; até 2 imagens já tratadas.
- **`portfolio_itens`** — imagens do portfólio com `texto_alternativo` obrigatório (WCAG,
  RNF-21) e largura/altura (evita salto de layout).

---

## 5. Máquinas de estado

### 5.1 Agendamento

```mermaid
stateDiagram-v2
  [*] --> confirmado: criar_agendamento (site) / admin_criar_agendamento (manual)
  [*] --> reagendamento_pendente: solicitar_reagendamento (linha nova, mesmo grupo)
  reagendamento_pendente --> confirmado: admin aprova
  reagendamento_pendente --> recusado: admin recusa / job expira / admin muda status do original / conta excluída
  confirmado --> reagendado: admin aprova reagendamento (o original)
  confirmado --> cancelado: admin aprova cancelamento / admin cancela / conta excluída (só futuros)
  confirmado --> concluido: admin (só depois do início)
  confirmado --> faltou: admin (só depois do início)
  concluido --> confirmado: admin corrige
  concluido --> faltou: admin corrige
  faltou --> confirmado: admin corrige
  faltou --> concluido: admin corrige
  cancelado --> confirmado: admin desfaz (se o horário ainda estiver livre)
  reagendado --> [*]
  recusado --> [*]
```

- **Ocupam a agenda**: `confirmado`, `reagendamento_pendente`, `concluido`. `faltou` não ocupa
  (já passou) mas **consome** o uso do cupom; `cancelado`/`recusado`/`reagendado` devolvem.
- Um pedido de cancelamento **não** muda o status: o agendamento segue `confirmado` com
  "aguardando aprovação" (view `meus_agendamentos.aguardando_aprovacao`).

### 5.2 Solicitação

```mermaid
stateDiagram-v2
  [*] --> pendente: solicitar_cancelamento / solicitar_reagendamento (dentro do prazo)
  pendente --> aprovada: admin_decidir_solicitacao(true) / admin cancela o agendamento (pedido de cancelamento)
  pendente --> recusada: admin_decidir_solicitacao(false) / admin muda o status do agendamento
  pendente --> expirada: job a cada 15 min, quando o horário chega / conta excluída
```

---

## 6. Constraints-chave e concorrência (RF-12 "mesmo ao mesmo tempo")

```sql
alter table public.agendamentos add constraint agendamentos_sem_sobreposicao
  exclude using gist (grupo_id with <>, tstzrange(inicio, fim_com_intervalo, '[)') with &&)
  where (status in ('confirmado', 'reagendamento_pendente', 'concluido'));
```

- `tstzrange(inicio, fim_com_intervalo)` inclui o intervalo de 15 min **depois** de cada
  atendimento; como as duas linhas carregam o próprio intervalo, a folga vale dos dois lados,
  igual a `horariosLivres()`.
- `grupo_id with <>` (precisa de `btree_gist`) deixa o novo horário de um reagendamento
  encostar/sobrepor o **próprio** original (que continua confirmado até a decisão), mas nunca
  o de outra pessoa.
- Índices únicos parciais: no máximo um `confirmado` e um `reagendamento_pendente` por grupo.
- **Duas barreiras**: as RPCs que mexem na agenda pegam `pg_advisory_xact_lock` (uma chave
  fixa) e por isso se enfileiram; se alguém escrever por fora das RPCs, a `EXCLUDE` barra
  (testado com insert direto em duas sessões simultâneas: erro `23P01` na segunda).
- Último uso de cupom: `SELECT ... FOR UPDATE` na linha do cupom + o mesmo advisory lock.
- Isolamento: `READ COMMITTED` (padrão). A espera no lock faz a segunda transação enxergar o
  que a primeira gravou (doc PostgreSQL "Transaction Isolation" e "Explicit Locking").

---

## 7. Segurança: RLS, grants e políticas por tabela

Legenda: **A** = admin (`(select private.eh_admin())`, exige `aal2`); **própria** =
`cliente_id = (select private.meu_cliente_id())` ou `user_id = (select auth.uid())`.
Toda política tem `to anon`/`to authenticated` explícito e funções embrulhadas em `select`
(doc Supabase: "RLS Performance and Best Practices").

| tabela | anon | authenticated (cliente) | admin (aal2) |
|---|---|---|---|
| configuracoes | SELECT | SELECT | UPDATE (colunas listadas) |
| categorias_servico | SELECT | SELECT | INSERT/UPDATE/DELETE |
| servicos | SELECT `ativo` | SELECT ativos + os do próprio histórico | tudo |
| expediente | SELECT | SELECT | tudo |
| bloqueios | — | — (0 linhas) | tudo |
| clientes | — | SELECT própria; **sem escrita** (RPC) | SELECT todas |
| consentimentos | — | SELECT próprios; **sem escrita** (RPC) | SELECT |
| cupons, cupom_servicos | — | — (0 linhas; códigos não listáveis) | tudo |
| agendamentos | — | SELECT próprios; **sem escrita** (RPC) | SELECT; escrita só por RPC |
| solicitacoes | — | SELECT próprias | SELECT; decisão por RPC |
| historico_status | — | — | SELECT |
| feedbacks | — (lista pública só pela RPC) | SELECT próprios | SELECT, UPDATE (`moderacao`), DELETE |
| feedback_imagens | — | SELECT das próprias | SELECT, DELETE |
| portfolio_itens | SELECT `publicado` | SELECT `publicado` | tudo |

Views (todas `security_invoker = true`, só `authenticated`):
`meus_agendamentos` (com `aguardando_aprovacao`, `prazo_limite`, `pode_solicitar`,
`pode_enviar_feedback`), `agenda_admin` (com nome/celular/e-mail; para não admin a RLS das
tabelas devolve só as próprias linhas), `resumo_clientes` (RF-27).

Outros pontos:
- `revoke all` de anon/authenticated em todas as tabelas e sequências e grants explícitos;
  `alter default privileges ... revoke` para objetos futuros (doc "Securing your API").
- `private` não está nos schemas expostos; anon/authenticated têm só `USAGE` e EXECUTE pontual.
- **Celular (RNF-03)**: só sai em `clientes` (própria/admin), `agenda_admin` (admin),
  `resumo_clientes` e `exportar_meus_dados`. `horarios_disponiveis` e `feedbacks_publicos`
  nunca devolvem dado pessoal (testado).

---

## 8. RPCs (API)

Todas em `public` como envelopes `SECURITY INVOKER`; a lógica está na função de mesmo nome
em `private` (`SECURITY DEFINER`, `set search_path = ''`). Erros de negócio: SQLSTATE
`P0001`, `message` = **código estável**, `detail` = frase pronta no tom do DESIGN.md. No
supabase-js: `error.message` / `error.details`. Acesso negado: SQLSTATE `42501`,
`ACESSO_NEGADO`.

### 8.1 Públicas (anon e authenticated)

| função | retorno | algoritmo / regras |
|---|---|---|
| `horarios_disponiveis(p_servico_id uuid, p_de date = null, p_ate date = null, p_reagendar_agendamento_id uuid = null)` | `table(data date, hora text, inicio timestamptz)` | Horizonte = de hoje até o N-ésimo dia com expediente (`ultimo_dia_aberto`). Para cada dia: inícios de `passo_min` em `passo_min` dentro de cada janela enquanto `início + duração ≤ fim da janela`; descarta `< now() + antecedência` (relógio do servidor); descarta os que tocam bloqueio `[ini, ini+dur)`; descarta os que colidem com quem ocupa a agenda: `[ini, ini+dur+intervalo) && [a.inicio, a.fim_com_intervalo)`. Com `p_reagendar_agendamento_id` usa duração/intervalo do agendamento e ignora o próprio grupo. Serviço inativo/inexistente → 0 linhas. |
| `previa_preco(p_servico_id uuid, p_codigo text = null)` | `jsonb {ok, codigo_erro, preco_centavos, desconto_centavos, valor_final_centavos, cupom_codigo, promocao, mensagem}` | Sem código: melhor promoção automática vigente. Com código: exige login; conta tentativas; após `max_tentativas_cupom_hora` erros em 1 h devolve `MUITAS_TENTATIVAS`. Mensagens iguais às de `aplicarCupom()` + "vale a partir de", "já foi usado o número máximo de vezes", "Você já usou...". Registra cada código testado em `private.tentativas_cupom`. |
| `feedbacks_publicos(p_limite int = 20, p_antes timestamptz = null)` | `table(id, nota, comentario, nome_publico, servico, criado_em, imagens text[])` | Só `autoriza_publicacao and moderacao = 'aprovado'`. Paginação por `p_antes`. Máx. 50. |

### 8.2 Cliente logada (authenticated)

| função | regras e erros |
|---|---|
| `criar_agendamento(p_servico_id, p_data date, p_hora time, p_codigo_cupom = null) → agendamentos` | advisory lock → `NAO_AUTENTICADA`, `DADOS_INCOMPLETOS` (sem ficha, nome ou celular), `EMAIL_NAO_CONFIRMADO`, `ACEITE_PENDENTE` (versão vigente dos termos/privacidade), `SERVICO_INDISPONIVEL`, `LIMITE_AGENDAMENTOS` (futuros confirmados ≥ máximo), `HORARIO_INDISPONIVEL` (início ∉ `slots_livres` ou `exclusion_violation`), `CUPOM_INVALIDO` (código não validado antes em `previa_preco` na última hora, ou inválido). Nasce `confirmado`, com fotografia de preço/duração/intervalo/cupom/prazo. |
| `solicitar_cancelamento(p_agendamento_id, p_motivo = null) → solicitacoes` | só os próprios (`AGENDAMENTO_NAO_ENCONTRADO`), só `confirmado` (`STATUS_INVALIDO`), `now() ≤ inicio − prazo` (`FORA_DO_PRAZO`), um pendente (`SOLICITACAO_PENDENTE`). |
| `solicitar_reagendamento(p_agendamento_id, p_data, p_hora, p_motivo = null) → solicitacoes` | mesmas checagens + novo horário livre (ignorando o próprio grupo) → cria linha `reagendamento_pendente` que **já ocupa** o horário (RF-14). |
| `aceitar_termos_vigentes() → boolean` | grava aceite das versões atuais (idempotente). |
| `definir_consentimento_promocoes(p_concedido boolean) → consentimentos` | nova linha no histórico (concede/revoga). |
| `atualizar_meus_dados(p_nome, p_celular) → clientes` | valida e normaliza. O e-mail muda pelo Auth (`auth.updateUser`, com confirmação); o trigger copia para `clientes`. |
| `exportar_meus_dados() → jsonb` | portabilidade (LGPD art. 18): ficha, conta, consentimentos, agendamentos, pedidos, feedbacks. |
| `enviar_feedback(p_agendamento_id, p_nota smallint, p_comentario, p_autoriza_publicacao boolean) → feedbacks` | só agendamento próprio `concluido` (`FEEDBACK_NAO_PERMITIDO`), um por agendamento (`FEEDBACK_DUPLICADO`), nota 1–5, comentário ≤ 1000, autorização explícita obrigatória. |

### 8.3 Admin (authenticated + `private.admins` + `aal2`)

| função | regras |
|---|---|
| `admin_criar_agendamento(p_servico_id, p_data, p_hora, p_cliente_id = null, p_nome = null, p_celular = null, p_email = null, p_preco_centavos = null, p_codigo_cupom = null)` | RF-23. Cliente existente ou ficha manual nova. Preço combinado **ou** cupom. Pode ignorar expediente/antecedência/bloqueio (decisão dela), nunca a sobreposição. |
| `admin_alterar_status(p_agendamento_id, p_status, p_motivo = null)` | transições da seção 5; `concluido`/`faltou` só após o início; encerra pedido pendente. |
| `admin_decidir_solicitacao(p_solicitacao_id, p_aprovar boolean, p_resposta = null)` | aprovar cancelamento → `cancelado`; aprovar reagendamento → original `reagendado`, novo `confirmado` (recusa se o novo já passou); recusar reagendamento → novo `recusado`. |
| `admin_atualizar_cliente_manual(p_cliente_id, p_nome, p_celular, p_email)` | só fichas manuais (as com conta são da própria cliente). |
| `admin_vincular_cliente(p_cliente_manual_id, p_cliente_conta_id)` | junta a ficha manual na conta criada depois (nunca automático por e-mail). |
| `admin_dashboard(p_de date, p_ate date) → jsonb` | RF-30: faturamento estimado (soma de `valor_final` dos concluídos), agendamentos por status, clientes novas × recorrentes, serviços mais agendados, ocupação (minutos reservados ÷ minutos de expediente − bloqueios, via multirange), 5 horários mais ociosos (dia da semana × hora), faltas/cancelamentos e taxa de faltas, uso de cupons/promoções. Período ≤ 1 ano. |

### 8.4 Só serviço

| função | quem |
|---|---|
| `anonimizar_conta(p_user_id uuid) → jsonb` | só `service_role`, para uso administrativo. A Edge Function `excluir-conta` não a chama (só faz `deleteUser`; ver seção 11). Devolve os caminhos de imagens a apagar. |
| `private.expirar_solicitacoes()` | pg_cron. |

---

## 9. Triggers

| trigger | tabela | o que faz |
|---|---|---|
| `*_atualizado_em` | 7 tabelas | `atualizado_em = now()` |
| `agendamentos_derivados` | agendamentos (BEFORE) | `grupo_id` padrão = `id`; calcula `fim` e `fim_com_intervalo` |
| `agendamentos_historico` | agendamentos (AFTER) | grava `historico_status` (motivo vem de `app.motivo_status`, setado pelas RPCs) |
| `feedbacks_moderado_em` | feedbacks | carimba `moderado_em` |
| `ao_criar_usuario` | `auth.users` (AFTER INSERT) | cria `clientes` a partir de `raw_user_meta_data` **saneado** (o usuário controla esse campo: `nome`, `celular`, `aceite_termos`, `aceite_promocoes`); grava os aceites com a versão vigente; ignora login anônimo; nunca derruba o cadastro (testado com metadados hostis) |
| `ao_atualizar_email` | `auth.users` | copia e-mail confirmado para `clientes` |
| `clientes_desvinculado` | clientes | quando a usuária é apagada do Auth (pela Edge Function `excluir-conta` ou direto no painel), a FK `ON DELETE SET NULL` zera o `user_id` e o gatilho anonimiza a ficha e cancela os agendamentos futuros, na mesma transação |

---

## 10. Storage

| bucket | público? | limites | quem escreve | quem lê |
|---|---|---|---|---|
| `portfolio` | sim (URL pública/CDN) | 5 MB; jpeg/png/webp/avif | admin (aal2) | todos |
| `feedback-recebidas` | não | 5 MB; jpeg/png/webp | a cliente, em `<uid>/<feedback_id>/<1\|2>.<ext>`, só para feedback próprio criado há < 24 h com < 2 imagens | a dona; a Edge Function |
| `feedback-imagens` | não | 2 MB; webp/jpeg | só a Edge Function (service_role) | anon/todos se o feedback é público (URL assinada); a dona; admin |

**RNF-10 / RF-15 (tipo real e EXIF):** o limite de MIME do bucket confia no content-type
enviado. Por isso o upload da cliente cai num bucket de quarentena e a Edge Function
`processar-imagens-feedback` lê os bytes mágicos, recusa o que não é JPG/PNG/WebP, reencoda
(o que descarta EXIF/GPS), grava em `feedback-imagens/<feedback_id>/<n>.webp`, insere
`feedback_imagens` e apaga o original. Se o Storage do Supabase remove EXIF sozinho: **não
verificado** (a doc consultada não afirma isso).

Apagar arquivo é pela API do Storage, não por SQL (doc "Delete objects"). Uma usuária que
é dona de objetos no Storage não pode ser apagada do Auth (doc "Managing user data"): a
Edge Function apaga os arquivos antes.

---

## 11. Edge Functions (`excluir-conta` está implementada; as outras são desenho)

1. **`excluir-conta`** (RF-16), em `supabase/functions/excluir-conta/`: confere o JWT
   (`auth.getUser`) e chama `auth.admin.deleteUser(uid)`. Só isso. A FK `ON DELETE SET NULL`
   de `clientes.user_id` dispara o gatilho `clientes_desvinculado`, que anonimiza a ficha e
   cancela os agendamentos futuros na mesma transação do Auth. Se o `deleteUser` falhar, nada
   mudou e a cliente pode tentar de novo (chamar `anonimizar_conta` antes baniria a conta e
   travaria a nova tentativa). `anonimizar_conta` fica no banco para uso administrativo.
   Quando existir Storage de feedback, a função terá de apagar `feedback-recebidas/<uid>/` e as
   imagens devolvidas **antes** do `deleteUser`. Observação da doc: o JWT já emitido continua
   válido até expirar; sem a ficha vinculada, `meu_cliente_id()` devolve NULL.
2. **`processar-imagens-feedback`** (RNF-10): descrita acima.
3. **Notificações por e-mail** (em aberto): quando decidirem, trigger + `pg_net` ou webhook
   do banco chamando uma função que envia pelo SMTP próprio. Nenhuma tabela foi criada para
   isso agora (YAGNI); o `historico_status` já guarda os eventos.

Segredos: só em variáveis de ambiente/Secrets do Supabase (RNF-06); nomes não podem começar
com `SUPABASE_` (doc "Edge Function secrets").

---

## 12. Jobs (Supabase Cron / pg_cron)

| job | quando | o que |
|---|---|---|
| `expirar-solicitacoes` | `*/15 * * * *` | pedidos pendentes cujo horário (original ou novo) chegou → `expirada` (o novo horário vira `recusado`); limpa `tentativas_cupom` > 1 dia |

Curto e idempotente (a doc recomenda jobs curtos; até 8 simultâneos). `create extension pg_cron` dentro de migração: funcionou no stub; no Supabase o normal é habilitar pelo painel (Integrations > Cron), **não verificado** se a migração sozinha basta. Retenção de contas
inativas: **sem job** até o dono decidir (pergunta 6).

---

## 13. Matriz de rastreabilidade

| req. | onde é atendido | teste |
|---|---|---|
| RF-01 | `servicos` (`ativo`, preço em centavos), RLS anon só ativos | 070 |
| RF-02 | `portfolio_itens`, bucket `portfolio` | 070 (CRUD admin) |
| RF-03 | `feedbacks_publicos()`, `nome_publico`, bucket `feedback-imagens` | 060 |
| RF-04 | fora do banco (páginas); versões em `configuracoes` | — |
| RF-10 | Auth (signUp) + trigger `ao_criar_usuario` + `consentimentos` (promoção opcional, separada) | 030, 070 |
| RF-11 | **Supabase Auth** (fora do modelo). Ver pergunta 1 (senha × código) | não verificado aqui |
| RF-12 | `horarios_disponiveis`, `criar_agendamento`, `EXCLUDE`, advisory lock, `previa_preco` | 020, 040, concorrência |
| RF-13 | view `meus_agendamentos` + RLS | 030 |
| RF-14 | `solicitar_cancelamento/reagendamento`, `prazo_cancelamento_horas` fotografado, `pode_solicitar` | 050 |
| RF-15 | `enviar_feedback`, `feedback_imagens`, buckets, Edge Function | 060 |
| RF-16 | `atualizar_meus_dados`, Auth (e-mail), `definir_consentimento_promocoes`, `exportar_meus_dados`, Edge Function `excluir-conta` (+ gatilho `clientes_desvinculado`) | 030, 060 |
| RF-20 | `expediente`, `configuracoes.intervalo_min/passo_min`; agendamentos guardam a fotografia | 020, 070 |
| RF-21 | `bloqueios` + `slots_livres` (efeito imediato: a consulta é feita na hora) | 020 |
| RF-22 | `servicos`, `categorias_servico` (RLS admin) | 070 |
| RF-23 | view `agenda_admin`, `admin_criar_agendamento`, `admin_alterar_status` | 050, 060 |
| RF-24 | `cupons`, `cupom_servicos`, `calcular_desconto`, `previa_preco` | 040, concorrência |
| RF-25 | `admin_decidir_solicitacao`, índice de pendentes, `agenda_admin.solicitacao_pendente_*` | 050 |
| RF-26 | `configuracoes.prazo_cancelamento_horas` | 050 |
| RF-27 | view `resumo_clientes` | 030 |
| RF-28 | `feedbacks.moderacao` (ocultar), DELETE admin (remover) | 060 |
| RF-29 | `portfolio_itens` + bucket | 070 |
| RF-30 | `admin_dashboard` | 080, desempenho |
| RNF-01 | `private.admins` + `aal2`; TOTP no Auth | 010, 030, 070 |
| RNF-02 | RLS + RPCs sem escrita direta | 030, 070 |
| RNF-03 | colunas expostas por papel (seção 7) | 030, 060 |
| RNF-04 | só nome/e-mail/celular. **Sessão no navegador**: ver pergunta 2 | — |
| RNF-05 | `consentimentos` append-only com data/hora | 070 |
| RNF-06 | fora do banco (Secrets); nenhum segredo nas migrações | — |
| RNF-07 | **Supabase Auth rate limits** + limite de cupom (`tentativas_cupom`) | 040 (cupom) |
| RNF-08 | **Supabase Auth** usa bcrypt (doc "Password security") | não verificado aqui |
| RNF-09 | HTTPS do Supabase/hosting; erros sem dado pessoal (`detail` genérico) | — |
| RNF-10 | buckets com MIME/tamanho + Edge Function | 060 (políticas) |
| RNF-20/21 | fora do banco; `texto_alternativo` obrigatório no portfólio | — |
| RNF-22 | `at time zone 'America/Sao_Paulo'`, `private.hoje()` | testes em 2 fusos |

---

## 14. Decisões de projeto e alternativas descartadas

| decisão | por quê | descartado |
|---|---|---|
| Uma tabela `clientes` (com conta ou manual) e `agendamentos.cliente_id NOT NULL` | agendamento manual (RF-23) e histórico (RF-27) no mesmo lugar; anonimizar sem quebrar FK | `profiles` 1:1 com `auth.users` + campos "avulsos" no agendamento (dois caminhos para tudo) |
| Agendamento nasce `confirmado` | RF-12 diz "confirma"; não há passo de aprovação de novos horários | status `pendente` inicial |
| Reagendamento = nova linha no mesmo `grupo_id` | RF-14 exige reservar o novo horário enquanto aguarda; a `EXCLUDE` protege os dois | guardar "novo horário" só na solicitação (não reservaria nada) |
| Fotografia de preço/duração/intervalo/prazo | mudar catálogo não reescreve passado; faturamento estável | tabela de histórico de preços |
| Admin por tabela `private.admins` + `aal2` | revogação imediata, sem Auth Hook, nada em `user_metadata` (que a usuária controla) | claim custom via Custom Access Token Hook (vale até o JWT expirar); `app_metadata` |
| DEFINER em `private` + envelope INVOKER em `public` | recomendação da doc; o schema exposto não tem função com privilégio | DEFINER direto em `public` |
| Advisory lock + EXCLUDE | fila simples e barreira final | `SERIALIZABLE` com retry no cliente; lock por linha de "slot" (exige tabela de slots) |
| Disponibilidade calculada na hora (sem tabela de slots) | expediente/bloqueio mudam e o efeito é imediato (RF-21); volume pequeno (≈ 50 ms para 30 dias com 6.600 agendamentos) | materializar slots |
| Um desconto por agendamento; código digitado substitui promoção | regra simples e explicável; front atual aplica um cupom | acumular (pergunta 4) |
| Cupom só vale no agendamento se validado antes em `previa_preco` | erro dentro de `criar_agendamento` é desfeito e não deixaria rastro: seria um canal ilimitado para adivinhar códigos (achado na revisão) | confiar só no limite da prévia |
| Consentimentos append-only | prova de consentimento com data/hora (RNF-05) | colunas booleanas em `clientes` |
| Sem tabela de notificações | não há canal decidido; YAGNI | fila de e-mails |
| Dados de exemplo em `seed.sql`; linha de configuração em migração | `seed.sql` só roda localmente (doc "Seeding") e a configuração precisa existir em produção | tudo em migração |

---

## 15. Perguntas em aberto para o dono (com recomendação)

1. **Login das clientes: senha (RF-11) ou código por e-mail (spec de 28/11)?** Os dois
   documentos divergem. O modelo funciona com ambos (só depende de `auth.users`).
   *Recomendo* código/link por e-mail (sem senha para vazar; o rate limit do Auth cuida de
   RNF-07) e atualizar RF-11. A admin continua com senha forte + TOTP.
   **Decidido em 01/12/2026 (substitui a recomendação):** e-mail e senha, sem confirmação de
   e-mail e sem SMTP, para o site não depender de envio de e-mail. O e-mail da cliente não é
   verificado (riscos na spec `2026-12-01-front-cliente-design.md`).
2. **Sessão no navegador**: o supabase-js guarda a sessão no `localStorage` por padrão;
   DESIGN §7 pede cookie HttpOnly e nada em localStorage. Num site estático sem servidor não
   há como emitir cookie HttpOnly. *Recomendo* aceitar a sessão do supabase-js (RNF-04 já
   diz "além da sessão") e registrar a decisão, ou prever um proxy (deixa de ser só estático).
   **Decidido em 01/12/2026:** a sessão fica só na memória (`persistSession: false`); recarregar
   a página pede e-mail e senha de novo.
3. **`dias_abertos` = 30 dias com expediente** (igual ao front) **ou 30 dias corridos?**
   *Recomendo* corridos (mais fácil de explicar), mas mantive a paridade com o front.
4. **Cupom + promoção acumulam?** Hoje: não; o código digitado substitui a promoção.
5. **Moderação de feedback prévia ou imediata?** Hoje imediata (flag
   `moderacao_previa_feedback` pronta para trocar).
6. **Retenção de contas inativas** (LGPD): quanto tempo até anonimizar? Sem job até decidir.
   *Sugestão*: 24 meses sem agendamento → aviso por e-mail → anonimização.
7. **Na exclusão da conta, feedback é removido ou anonimizado?** Hoje removido (o RF-16
   permite os dois; remover é o mais seguro).
8. **Horários futuros na exclusão**: hoje são cancelados (libera a agenda). Confirmar.
9. **Limite de horários futuros por cliente**: 3 (anti-abuso). Confirmar o número.
10. **Tamanho máximo das imagens do feedback**: 5 MB no envio, 2 MB depois de tratadas.
11. **CAPTCHA**: a doc do Supabase recomenda; o projeto evita terceiros. Sem CAPTCHA, o que
    segura abuso é: e-mail confirmado obrigatório, rate limit do Auth e limite de 3 horários.
    *Recomendo* começar sem e ligar Turnstile/hCaptcha se houver abuso.
    (Desde 01/12/2026 não há e-mail confirmado: o que segura abuso é o rate limit do Auth e o
    limite de 3 horários.)
12. **Prazo de cancelamento**: o modelo usa o prazo **vigente na hora do agendamento**
    (fotografado). Se a Rachel aumentar o prazo, vale só para os novos. Confirmar.
13. **Reagendar para um horário dentro do prazo** (ex.: amanhã): hoje é permitido se estiver
    livre e respeitar a antecedência. Confirmar.
14. **Desistir de um pedido pendente** pela cliente: não implementado (ela fala com a Rachel).
15. **Plano do Supabase**: no Free não há backup e o projeto pausa após 1 semana sem uso.
    *Recomendo* Pro em produção ou, no mínimo, `supabase db dump` diário por GitHub Actions
    (o "Backup do banco" em aberto nos requisitos).
    **Decidido em 01/12/2026:** custo R$ 0, só planos gratuitos. O backup diário é um workflow
    do GitHub Actions, que também mantém o projeto ativo (`docs/ops/backup.md`).
16. **Configuração do projeto** (checklist, não é decisão de modelagem): confirmação de e-mail
    **ligada**, login anônimo **desligado**, SMTP próprio (o SMTP embutido manda 2 e-mails/h),
    MFA TOTP ligado, Realtime/GraphQL desligados para estas tabelas, CSP com a URL do
    Supabase em `connect-src`/`img-src`.
    **Substituído em 01/12/2026:** confirmação de e-mail **desligada** e sem SMTP (item 1);
    login anônimo desligado, TOTP ligado e CSP com a URL em `connect-src` continuam. O passo a
    passo atual está em `docs/ops/projeto-supabase.md`, seção 5.

---

## 16. Ordem das migrações e seed

| # | arquivo | conteúdo |
|---|---|---|
| 1 | `20261201000100_extensoes_e_tipos.sql` | `btree_gist`, schema `private`, revogação de privilégios padrão, enums, `faixa_horario`, `private.fuso/hoje/chave_agenda` |
| 2 | `20261201000200_tabelas.sql` | tabelas e checks |
| 3 | `20261201000300_constraints_indices.sql` | `EXCLUDE`, únicos parciais, índices |
| 4 | `20261201000400_funcoes_rpc.sql` | funções privadas, triggers, RPCs, grants em `private` |
| 5 | `20261201000450_api_publica.sql` | envelopes em `public`, views, grants |
| 6 | `20261201000500_rls.sql` | RLS e políticas |
| 7 | `20261201000600_storage.sql` | buckets e políticas de `storage.objects` |
| 8 | `20261201000700_dados_iniciais.sql` | linha de `configuracoes` (+ instrução para promover a Rachel a admin) |
| 9 | `20261201000800_jobs.sql` | `pg_cron` + job |
| — | `supabase/seed.sql` | categorias, 6 serviços, expediente e cupom `BEMVINDA10` do front (só local) |

Promover a admin em produção (uma vez, no SQL Editor, depois de ela criar a conta e o TOTP):
`insert into private.admins (user_id) select id from auth.users where email = '<e-mail>';`

---

## 17. Estratégia de testes

- **pgTAP** em `supabase/tests/` (roda com `supabase test db`): 9 arquivos, **197 asserções**,
  executados duas vezes (sessão em `UTC` e em `Pacific/Kiritimati`). Cada arquivo roda numa
  transação com rollback; o `000_helpers.sql` cria o schema `testes` (helpers para criar
  usuária, simular JWT/aal e escolher datas).
- **Concorrência real** (`testes-locais/concorrencia.sh`): duas sessões `psql` simultâneas,
  a primeira segura a transação 2 s. Casos: mesmo horário, horários sobrepostos, início
  dentro dos 15 min de intervalo, último uso de cupom e insert direto sem RPC/advisory lock.
  Resultado: **5/5**, sempre só uma confirma.
- **Desempenho** (`desempenho.sql`): 6.600 agendamentos (~3 anos): `horarios_disponiveis` de
  30 dias ≈ 46 ms; `admin_dashboard` de 1 ano ≈ 13 ms (era 1,5 s antes da revisão).

Cenários pedidos × arquivo: 1 → 020 + concorrência; 2 → 020; 3 → 020; 4 → 020; 5 → 030
(+070); 6 → 040 + concorrência; 7 → 050; 8 → 060; 9 → 060; 10 → 060; 11 → 010, 060, 070.

Limites do teste: o stub reproduz papéis, `auth.uid()/jwt()`, `auth.users` e um `storage`
mínimo; **não** reproduz o PostgREST, o Auth (e-mails, MFA real, rate limits) nem a API do
Storage (o limite de MIME/tamanho do bucket não foi exercitado). O papel `postgres` foi
criado sem superusuário e com `BYPASSRLS`, como no Supabase; o direito de criar políticas em
`storage.objects` foi aproximado (**não verificado** no Supabase real).

---

## 18. LGPD

- Finalidade e minimização: só nome, e-mail, celular; nada sensível.
- Base legal: execução de contrato (agendar) e consentimento (promoções), com histórico.
- Direitos do titular (art. 18): acesso/portabilidade (`exportar_meus_dados`), correção
  (`atualizar_meus_dados`, e-mail pelo Auth), revogação (`definir_consentimento_promocoes`),
  eliminação (`excluir-conta` apaga o usuário no Auth; o gatilho `clientes_desvinculado`
  anonimiza a ficha).
- Na exclusão ficam só dados não pessoais necessários ao negócio: data, serviço e valor do
  atendimento (faturamento, RF-30). Motivos digitados pela cliente são apagados.
- Logs: erros não carregam dado pessoal (mensagens fixas). Logs do Supabase/PostgREST
  ficam fora do modelo (**não verificado** o que eles retêm).
- Retenção: pergunta 6.

## 19. Desempenho

Volume esperado: uma profissional, ~10 atendimentos/dia. Índices em `agendamentos`
(`cliente_id, inicio`), (`inicio`), GiST da `EXCLUDE` (usado também na busca de
colisão), parciais em pendências, feedbacks públicos e portfólio. Políticas com
`(select ...)` para o planner avaliar uma vez por consulta (initPlan). Medições na seção 17.

---

## 20. Revisão: o que mudou do primeiro rascunho

Depois que a primeira versão passou nos testes, refiz a leitura dos requisitos e tentei
quebrar o modelo como cliente mal-intencionada. Achados e correções:

1. **Canal ilimitado para adivinhar cupom.** A prévia limitava tentativas, mas
   `criar_agendamento` com um código errado lançava erro, que desfaz a transação e não
   deixava rastro; dava para chutar códigos sem limite. **Correção**: o código só é aceito
   se validado com sucesso em `previa_preco` na última hora (a prévia registra todas as
   tentativas). Teste novo em 040.
2. **Admin não conseguia cadastrar expediente**: a constraint usa o construtor do tipo
   `faixa_horario` e o `revoke` geral tirou o EXECUTE. **Correção**: grant explícito. Teste
   novo em 070.
3. **Dashboard devolvia `NULL` inteiro** em período sem expediente (`jsonb_set` é STRICT e a
   taxa de ocupação era NULL). **Correção**: `coalesce(..., 'null')`. Teste novo em 080.
4. **Dashboard lento** (1,5 s para 1 ano): a ociosidade comparava cada slot com cada
   agendamento. **Correção**: tempo ocupado como multirange (13 ms).
5. **Primeiro nome dependia do locale do banco**: com locale `C`, "Ângela" virava "ngela".
   **Correção**: `collate pg_c_utf8` (provedor builtin do PG 17). Teste novo em 070.
6. **Fidelidade do ambiente de teste**: o primeiro stub tinha `postgres` superusuário, o que
   esconderia erros de permissão. Passou a ser sem superusuário com `BYPASSRLS`, como no
   Supabase; isso revelou o ajuste de dono/USAGE no schema `storage` do stub.
7. **Ataques testados que já estavam bloqueados**: ler ou alterar dados de outra cliente
   (tabelas, views, RPCs com id alheio); escrita direta em tabelas sensíveis; metadados de
   cadastro hostis (`"admin": true`, `"role": "service_role"`, celular inválido); sessão
   anônima; e-mail não confirmado; hora com segundos ou fora da grade; datas fora do
   horizonte; admin sem `aal2`; admin removida com JWT ainda válido; cliente alterando
   configuração (a RLS filtra o UPDATE); anexar imagem ao feedback alheio ou na pasta alheia.

Riscos que continuam (não resolvidos no banco): abuso com muitas contas reais (mitigado por
e-mail confirmado e limite de 3 horários; ver CAPTCHA); a cliente pode subir até 8 arquivos
brutos por feedback (nomes 1/2 × 4 extensões) na quarentena, que a Edge Function ignora e a
limpeza apaga; o JWT de uma conta excluída vale até expirar (sem efeito, pois não há mais
ficha).

---

## 21. Fontes consultadas (29/11/2026)

Supabase: Row Level Security (`supabase.com/docs/guides/database/postgres/row-level-security`);
Database Functions (`/guides/database/functions`); Securing your API (`/guides/api/securing-your-api`);
MFA (`/guides/auth/auth-mfa`); Custom Claims & RBAC (`/guides/database/postgres/custom-claims-and-role-based-access-control-rbac`);
Storage Access Control (`/guides/storage/security/access-control`); Creating Buckets
(`/guides/storage/buckets/creating-buckets`); File limits (`/guides/storage/uploads/file-limits`);
Delete objects (`/guides/storage/management/delete-objects`); Managing user data
(`/guides/auth/managing-user-data`); Rate limits (`/guides/auth/rate-limits`); SMTP
(`/guides/auth/auth-smtp`); Password security (`/guides/auth/password-security`); Auth Hooks
(`/guides/auth/auth-hooks`); Backups (`/guides/platform/backups`); Free project pausing
(`/guides/platform/free-project-pausing`) e `supabase.com/pricing`; Cron (`/guides/cron`);
Edge Function secrets (`/guides/functions/secrets`); Testing (`/guides/database/testing`);
Generating types (`/guides/api/rest/generating-types`); Seeding
(`/guides/local-development/seeding-your-database`); changelog 46080 e 45827.
PostgreSQL 17: Range Types (`postgresql.org/docs/17/rangetypes.html`), Constraints
(`ddl-constraints.html`), CREATE FUNCTION / "Writing SECURITY DEFINER Functions Safely"
(`sql-createfunction.html`), btree_gist (`btree-gist.html`), Transaction Isolation
(`transaction-iso.html`), Explicit Locking (`explicit-locking.html`), Date/Time Types
(`datatype-datetime.html`), CREATE VIEW (`sql-createview.html`), Row Security Policies
(`ddl-rowsecurity.html`). Versão do Postgres no Supabase: pulore.com/postgresql-end-of-life.

---

## Apêndice A — Dicionário de dados (gerado do banco testado)

#### `public.configuracoes`
Linha única com as regras gerais da agenda (RF-20, RF-26). Mudanças valem para agendamentos NOVOS; os existentes guardam os valores da época.

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| id | boolean | não | true |
| intervalo_min | smallint | não | 15 |
| passo_min | smallint | não | 30 |
| antecedencia_min | integer | não | 120 |
| dias_abertos | smallint | não | 30 |
| prazo_cancelamento_horas | smallint | não | 48 |
| max_agendamentos_futuros | smallint | não | 3 |
| max_tentativas_cupom_hora | smallint | não | 10 |
| moderacao_previa_feedback | boolean | não | false |
| versao_termos | text | não | 'rascunho-2026-11-28'::text |
| versao_privacidade | text | não | 'rascunho-2026-11-28'::text |
| atualizado_em | timestamp with time zone | não | now() |

Restrições:
- `configuracoes_antecedencia_min_check`: CHECK (((antecedencia_min >= 0) AND (antecedencia_min <= 20160)))
- `configuracoes_dias_abertos_check`: CHECK (((dias_abertos >= 1) AND (dias_abertos <= 180)))
- `configuracoes_id_check`: CHECK (id)
- `configuracoes_intervalo_min_check`: CHECK (((intervalo_min >= 0) AND (intervalo_min <= 120)))
- `configuracoes_max_agendamentos_futuros_check`: CHECK (((max_agendamentos_futuros >= 1) AND (max_agendamentos_futuros <= 20)))
- `configuracoes_max_tentativas_cupom_hora_check`: CHECK (((max_tentativas_cupom_hora >= 1) AND (max_tentativas_cupom_hora <= 100)))
- `configuracoes_passo_min_check`: CHECK (((passo_min >= 5) AND (passo_min <= 240)))
- `configuracoes_prazo_cancelamento_horas_check`: CHECK (((prazo_cancelamento_horas >= 0) AND (prazo_cancelamento_horas <= 720)))
- `configuracoes_versao_privacidade_check`: CHECK (((char_length(versao_privacidade) >= 1) AND (char_length(versao_privacidade) <= 40)))
- `configuracoes_versao_termos_check`: CHECK (((char_length(versao_termos) >= 1) AND (char_length(versao_termos) <= 40)))
- `configuracoes_pkey`: PRIMARY KEY (id)

#### `public.categorias_servico`

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| id | smallint | não | identity |
| nome | text | não |  |
| ordem | smallint | não | 0 |

Restrições:
- `categorias_servico_nome_check`: CHECK (((char_length(btrim(nome)) >= 2) AND (char_length(btrim(nome)) <= 40)))
- `categorias_servico_pkey`: PRIMARY KEY (id)
- `categorias_servico_nome_key`: UNIQUE (nome)

#### `public.servicos`
Serviços (RF-01, RF-22). Desativar = ativo=false; nunca apagar serviço com histórico (FK restrict).

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| id | uuid | não | gen_random_uuid() |
| slug | text | não |  |
| nome | text | não |  |
| nome_curto | text | não |  |
| descricao | text | não | ''::text |
| duracao_min | smallint | não |  |
| preco_centavos | integer | não |  |
| categoria_id | smallint | não |  |
| ordem | smallint | não | 0 |
| ativo | boolean | não | true |
| criado_em | timestamp with time zone | não | now() |
| atualizado_em | timestamp with time zone | não | now() |

Restrições:
- `servicos_descricao_check`: CHECK ((char_length(descricao) <= 500))
- `servicos_duracao_min_check`: CHECK (((duracao_min >= 5) AND (duracao_min <= 720)))
- `servicos_nome_check`: CHECK (((char_length(btrim(nome)) >= 2) AND (char_length(btrim(nome)) <= 80)))
- `servicos_nome_curto_check`: CHECK (((char_length(btrim(nome_curto)) >= 1) AND (char_length(btrim(nome_curto)) <= 20)))
- `servicos_preco_centavos_check`: CHECK (((preco_centavos >= 0) AND (preco_centavos <= 10000000)))
- `servicos_slug_check`: CHECK (((slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'::text) AND (char_length(slug) <= 40)))
- `servicos_categoria_id_fkey`: FOREIGN KEY (categoria_id) REFERENCES categorias_servico(id) ON DELETE RESTRICT
- `servicos_pkey`: PRIMARY KEY (id)
- `servicos_slug_key`: UNIQUE (slug)

#### `public.expediente`
Janelas de atendimento por dia da semana, hora local de São Paulo (RF-20). Não há FK de agendamentos para cá: mudar o expediente nunca apaga agendamentos.

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| id | smallint | não | identity |
| dia_semana | smallint | não |  |
| hora_inicio | time without time zone | não |  |
| hora_fim | time without time zone | não |  |

Restrições:
- `expediente_check`: CHECK ((hora_fim > hora_inicio))
- `expediente_dia_semana_check`: CHECK (((dia_semana >= 0) AND (dia_semana <= 6)))
- `expediente_hora_fim_check`: CHECK ((EXTRACT(second FROM hora_fim) = (0)::numeric))
- `expediente_hora_inicio_check`: CHECK ((EXTRACT(second FROM hora_inicio) = (0)::numeric))
- `expediente_pkey`: PRIMARY KEY (id)
- `expediente_sem_sobreposicao`: EXCLUDE USING gist (dia_semana WITH =, faixa_horario(hora_inicio, hora_fim, '[)'::text) WITH &&)

#### `public.bloqueios`
Bloqueios pontuais: férias, feriados, compromissos (RF-21). Dia inteiro = da meia-noite local à meia-noite seguinte. Só a admin lê (o motivo é privado).

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| id | uuid | não | gen_random_uuid() |
| inicio | timestamp with time zone | não |  |
| fim | timestamp with time zone | não |  |
| motivo | text | sim |  |
| criado_em | timestamp with time zone | não | now() |
| criado_por | uuid | sim |  |

Restrições:
- `bloqueios_check`: CHECK ((fim > inicio))
- `bloqueios_motivo_check`: CHECK ((char_length(motivo) <= 200))
- `bloqueios_pkey`: PRIMARY KEY (id)

#### `public.clientes`
Dados pessoais mínimos (RNF-04): nome, e-mail, celular. Celular só em dígitos, com DDD, sem +55.

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| id | uuid | não | gen_random_uuid() |
| user_id | uuid | sim |  |
| origem | origem_cliente | não |  |
| nome | text | sim |  |
| email | text | sim |  |
| celular | text | sim |  |
| criado_em | timestamp with time zone | não | now() |
| atualizado_em | timestamp with time zone | não | now() |
| anonimizado_em | timestamp with time zone | sim |  |

Restrições:
- `clientes_anonimizada_sem_dados`: CHECK (((anonimizado_em IS NULL) OR ((user_id IS NULL) AND (nome IS NULL) AND (email IS NULL) AND (celular IS NULL))))
- `clientes_celular_check`: CHECK (((celular IS NULL) OR (celular ~ '^[1-9][0-9]{9,10}$'::text)))
- `clientes_email_check`: CHECK (((email IS NULL) OR ((char_length(email) <= 254) AND (POSITION(('@'::text) IN (email)) > 1))))
- `clientes_manual_tem_nome`: CHECK (((anonimizado_em IS NOT NULL) OR (origem = 'cadastro'::origem_cliente) OR (nome IS NOT NULL)))
- `clientes_nome_check`: CHECK (((nome IS NULL) OR ((char_length(btrim(nome)) >= 2) AND (char_length(btrim(nome)) <= 80))))
- `clientes_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL
- `clientes_pkey`: PRIMARY KEY (id)
- `clientes_user_id_key`: UNIQUE (user_id)

#### `public.consentimentos`
RF-10 (aceite de termos/privacidade com data/hora e versão) e RNF-05 (promoções: opcional, revogável). Só se insere; nunca se edita.

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| id | bigint | não | identity |
| cliente_id | uuid | não |  |
| tipo | tipo_consentimento | não |  |
| concedido | boolean | não |  |
| versao_documento | text | sim |  |
| registrado_em | timestamp with time zone | não | now() |

Restrições:
- `consentimentos_check`: CHECK (((tipo = 'promocoes_email'::tipo_consentimento) OR (concedido AND (versao_documento IS NOT NULL))))
- `consentimentos_versao_documento_check`: CHECK (((versao_documento IS NULL) OR (char_length(versao_documento) <= 40)))
- `consentimentos_cliente_id_fkey`: FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE
- `consentimentos_pkey`: PRIMARY KEY (id)

#### `public.cupons`
Cupons (código digitado) e promoções (automáticas) — RF-24. Validade em datas locais, inclusivas, conferidas na data em que a cliente agenda.

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| id | uuid | não | gen_random_uuid() |
| tipo | tipo_desconto | não |  |
| codigo | text | sim |  |
| descricao | text | não | ''::text |
| percentual | smallint | sim |  |
| valor_centavos | integer | sim |  |
| valido_de | date | não | ((now() AT TIME ZONE 'America/Sao_Paulo'::text))::date |
| valido_ate | date | sim |  |
| todos_servicos | boolean | não | false |
| limite_total | integer | sim |  |
| limite_por_cliente | integer | sim |  |
| ativo | boolean | não | true |
| criado_em | timestamp with time zone | não | now() |
| atualizado_em | timestamp with time zone | não | now() |

Restrições:
- `cupons_codigo_conforme_tipo`: CHECK (((tipo = 'cupom'::tipo_desconto) = (codigo IS NOT NULL)))
- `cupons_codigo_normalizado`: CHECK (((codigo IS NULL) OR (codigo ~ '^[A-Z0-9_-]{3,30}$'::text)))
- `cupons_descricao_check`: CHECK ((char_length(descricao) <= 200))
- `cupons_limite_por_cliente_check`: CHECK ((limite_por_cliente > 0))
- `cupons_limite_total_check`: CHECK ((limite_total > 0))
- `cupons_percentual_check`: CHECK (((percentual >= 1) AND (percentual <= 100)))
- `cupons_um_tipo_de_valor`: CHECK (((percentual IS NULL) <> (valor_centavos IS NULL)))
- `cupons_validade`: CHECK (((valido_ate IS NULL) OR (valido_ate >= valido_de)))
- `cupons_valor_centavos_check`: CHECK (((valor_centavos >= 1) AND (valor_centavos <= 10000000)))
- `cupons_pkey`: PRIMARY KEY (id)

#### `public.cupom_servicos`

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| cupom_id | uuid | não |  |
| servico_id | uuid | não |  |

Restrições:
- `cupom_servicos_cupom_id_fkey`: FOREIGN KEY (cupom_id) REFERENCES cupons(id) ON DELETE CASCADE
- `cupom_servicos_servico_id_fkey`: FOREIGN KEY (servico_id) REFERENCES servicos(id) ON DELETE CASCADE
- `cupom_servicos_pkey`: PRIMARY KEY (cupom_id, servico_id)

#### `public.agendamentos`
Cada linha é um horário. Reagendar cria NOVA linha (substitui_id → original, mesmo grupo_id) que ocupa a agenda enquanto aguarda aprovação (RF-14). Preço, duração, intervalo, cupom e prazo são copiados na criação (RF-20: mudanças posteriores não afetam).

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| id | uuid | não | gen_random_uuid() |
| grupo_id | uuid | não |  |
| substitui_id | uuid | sim |  |
| cliente_id | uuid | não |  |
| servico_id | uuid | não |  |
| inicio | timestamp with time zone | não |  |
| duracao_min | smallint | não |  |
| intervalo_min | smallint | não |  |
| fim | timestamp with time zone | não |  |
| fim_com_intervalo | timestamp with time zone | não |  |
| status | status_agendamento | não | 'confirmado'::status_agendamento |
| origem | origem_agendamento | não |  |
| preco_centavos | integer | não |  |
| cupom_id | uuid | sim |  |
| cupom_codigo | text | sim |  |
| desconto_centavos | integer | não | 0 |
| valor_final_centavos | integer | sim | GERADO: (preco_centavos - desconto_centavos) |
| prazo_cancelamento_horas | smallint | não |  |
| criado_por | uuid | sim |  |
| criado_em | timestamp with time zone | não | now() |
| atualizado_em | timestamp with time zone | não | now() |

Restrições:
- `agendamentos_cupom_codigo`: CHECK (((cupom_codigo IS NULL) OR (cupom_id IS NOT NULL)))
- `agendamentos_desconto_valido`: CHECK (((desconto_centavos >= 0) AND (desconto_centavos <= preco_centavos)))
- `agendamentos_duracao_min_check`: CHECK (((duracao_min >= 5) AND (duracao_min <= 720)))
- `agendamentos_fim_coerente`: CHECK (((fim > inicio) AND (fim_com_intervalo >= fim)))
- `agendamentos_intervalo_min_check`: CHECK (((intervalo_min >= 0) AND (intervalo_min <= 120)))
- `agendamentos_pendente_tem_original`: CHECK (((status <> 'reagendamento_pendente'::status_agendamento) OR (substitui_id IS NOT NULL)))
- `agendamentos_prazo_cancelamento_horas_check`: CHECK (((prazo_cancelamento_horas >= 0) AND (prazo_cancelamento_horas <= 720)))
- `agendamentos_preco_centavos_check`: CHECK ((preco_centavos >= 0))
- `agendamentos_cliente_id_fkey`: FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE RESTRICT
- `agendamentos_cupom_id_fkey`: FOREIGN KEY (cupom_id) REFERENCES cupons(id) ON DELETE RESTRICT
- `agendamentos_servico_id_fkey`: FOREIGN KEY (servico_id) REFERENCES servicos(id) ON DELETE RESTRICT
- `agendamentos_substitui_id_fkey`: FOREIGN KEY (substitui_id) REFERENCES agendamentos(id) ON DELETE RESTRICT
- `agendamentos_pkey`: PRIMARY KEY (id)
- `agendamentos_sem_sobreposicao`: EXCLUDE USING gist (grupo_id WITH <>, tstzrange(inicio, fim_com_intervalo, '[)'::text) WITH &&) WHERE ((status = ANY (ARRAY['confirmado'::status_agendamento, 'reagendamento_pendente'::status_agendamento, 'concluido'::status_agendamento])))

#### `public.solicitacoes`
Pedidos de cancelamento/reagendamento da cliente (RF-14) e decisão da Rachel (RF-25).

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| id | uuid | não | gen_random_uuid() |
| tipo | tipo_solicitacao | não |  |
| agendamento_id | uuid | não |  |
| novo_agendamento_id | uuid | sim |  |
| cliente_id | uuid | não |  |
| status | status_solicitacao | não | 'pendente'::status_solicitacao |
| motivo_cliente | text | sim |  |
| resposta_admin | text | sim |  |
| criado_em | timestamp with time zone | não | now() |
| decidido_em | timestamp with time zone | sim |  |
| decidido_por | uuid | sim |  |

Restrições:
- `solicitacoes_decisao`: CHECK (((status = 'pendente'::status_solicitacao) = (decidido_em IS NULL)))
- `solicitacoes_motivo_cliente_check`: CHECK ((char_length(motivo_cliente) <= 500))
- `solicitacoes_reagendamento_tem_novo`: CHECK (((tipo = 'reagendamento'::tipo_solicitacao) = (novo_agendamento_id IS NOT NULL)))
- `solicitacoes_resposta_admin_check`: CHECK ((char_length(resposta_admin) <= 500))
- `solicitacoes_agendamento_id_fkey`: FOREIGN KEY (agendamento_id) REFERENCES agendamentos(id) ON DELETE RESTRICT
- `solicitacoes_cliente_id_fkey`: FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE RESTRICT
- `solicitacoes_novo_agendamento_id_fkey`: FOREIGN KEY (novo_agendamento_id) REFERENCES agendamentos(id) ON DELETE RESTRICT
- `solicitacoes_pkey`: PRIMARY KEY (id)
- `solicitacoes_novo_agendamento_id_key`: UNIQUE (novo_agendamento_id)

#### `public.historico_status`
Trilha de auditoria das mudanças de status (preenchida por trigger). Só a admin lê.

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| id | bigint | não | identity |
| agendamento_id | uuid | não |  |
| status_anterior | status_agendamento | sim |  |
| status_novo | status_agendamento | não |  |
| alterado_por | uuid | sim |  |
| motivo | text | sim |  |
| alterado_em | timestamp with time zone | não | now() |

Restrições:
- `historico_status_motivo_check`: CHECK ((char_length(motivo) <= 500))
- `historico_status_agendamento_id_fkey`: FOREIGN KEY (agendamento_id) REFERENCES agendamentos(id) ON DELETE CASCADE
- `historico_status_pkey`: PRIMARY KEY (id)

#### `public.feedbacks`
Um feedback por atendimento concluído (RF-15). Público só se autoriza_publicacao e moderacao = aprovado (RF-03, RF-28). nome_publico = só o primeiro nome.

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| id | uuid | não | gen_random_uuid() |
| agendamento_id | uuid | não |  |
| cliente_id | uuid | não |  |
| nota | smallint | não |  |
| comentario | text | sim |  |
| autoriza_publicacao | boolean | não |  |
| moderacao | moderacao_feedback | não |  |
| nome_publico | text | não |  |
| criado_em | timestamp with time zone | não | now() |
| moderado_em | timestamp with time zone | sim |  |
| atualizado_em | timestamp with time zone | não | now() |

Restrições:
- `feedbacks_comentario_check`: CHECK ((char_length(comentario) <= 1000))
- `feedbacks_nome_publico_check`: CHECK (((char_length(nome_publico) >= 1) AND (char_length(nome_publico) <= 21)))
- `feedbacks_nota_check`: CHECK (((nota >= 1) AND (nota <= 5)))
- `feedbacks_agendamento_id_fkey`: FOREIGN KEY (agendamento_id) REFERENCES agendamentos(id) ON DELETE CASCADE
- `feedbacks_cliente_id_fkey`: FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE CASCADE
- `feedbacks_pkey`: PRIMARY KEY (id)
- `feedbacks_agendamento_id_key`: UNIQUE (agendamento_id)

#### `public.feedback_imagens`
Até 2 imagens por feedback, já sem EXIF (gravadas pela Edge Function processar-imagens-feedback).

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| id | uuid | não | gen_random_uuid() |
| feedback_id | uuid | não |  |
| ordem | smallint | não |  |
| caminho | text | não |  |
| largura | integer | sim |  |
| altura | integer | sim |  |
| criado_em | timestamp with time zone | não | now() |

Restrições:
- `feedback_imagens_altura_check`: CHECK (((altura >= 1) AND (altura <= 10000)))
- `feedback_imagens_caminho_check`: CHECK ((char_length(caminho) <= 300))
- `feedback_imagens_largura_check`: CHECK (((largura >= 1) AND (largura <= 10000)))
- `feedback_imagens_ordem_check`: CHECK ((ordem = ANY (ARRAY[1, 2])))
- `feedback_imagens_feedback_id_fkey`: FOREIGN KEY (feedback_id) REFERENCES feedbacks(id) ON DELETE CASCADE
- `feedback_imagens_pkey`: PRIMARY KEY (id)
- `feedback_imagens_caminho_key`: UNIQUE (caminho)
- `feedback_imagens_feedback_id_ordem_key`: UNIQUE (feedback_id, ordem)

#### `public.portfolio_itens`
Galeria (RF-02, RF-29). Imagem no bucket público portfolio; texto alternativo obrigatório (WCAG).

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| id | uuid | não | gen_random_uuid() |
| titulo | text | não |  |
| categoria | text | não |  |
| formato | text | sim |  |
| caminho_imagem | text | não |  |
| texto_alternativo | text | não |  |
| largura | integer | sim |  |
| altura | integer | sim |  |
| ordem | integer | não | 0 |
| publicado | boolean | não | true |
| criado_em | timestamp with time zone | não | now() |
| atualizado_em | timestamp with time zone | não | now() |

Restrições:
- `portfolio_itens_altura_check`: CHECK (((altura >= 1) AND (altura <= 10000)))
- `portfolio_itens_caminho_imagem_check`: CHECK ((char_length(caminho_imagem) <= 300))
- `portfolio_itens_categoria_check`: CHECK (((char_length(btrim(categoria)) >= 2) AND (char_length(btrim(categoria)) <= 40)))
- `portfolio_itens_formato_check`: CHECK ((char_length(formato) <= 40))
- `portfolio_itens_largura_check`: CHECK (((largura >= 1) AND (largura <= 10000)))
- `portfolio_itens_texto_alternativo_check`: CHECK (((char_length(btrim(texto_alternativo)) >= 5) AND (char_length(btrim(texto_alternativo)) <= 300)))
- `portfolio_itens_titulo_check`: CHECK (((char_length(btrim(titulo)) >= 2) AND (char_length(btrim(titulo)) <= 120)))
- `portfolio_itens_pkey`: PRIMARY KEY (id)
- `portfolio_itens_caminho_imagem_key`: UNIQUE (caminho_imagem)

#### `private.admins`
Quem é admin (só a Rachel). Fora da Data API; inserir via SQL/migração. Exige também aal2 (RNF-01).

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| user_id | uuid | não |  |
| criado_em | timestamp with time zone | não | now() |

Restrições:
- `admins_user_id_fkey`: FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
- `admins_pkey`: PRIMARY KEY (user_id)

#### `private.tentativas_cupom`
Cupons testados em previa_preco (aceitos e recusados). Recusados contam para o limite por hora; criar_agendamento só aceita código validado aqui na última hora (anti-adivinhação). Limpa após 1 dia.

| coluna | tipo | nulo? | padrão / gerado |
|---|---|---|---|
| id | bigint | não | identity |
| user_id | uuid | não |  |
| codigo | text | não |  |
| sucesso | boolean | não |  |
| em | timestamp with time zone | não | now() |

Restrições:
- `tentativas_cupom_codigo_check`: CHECK ((char_length(codigo) <= 60))
- `tentativas_cupom_pkey`: PRIMARY KEY (id)


## Apêndice B — Tipos TypeScript

Gerar depois de aplicar as migrações localmente:
`supabase gen types typescript --local --schema public > frontend/app/types/database.types.ts`
(**não executado aqui**: exige o Supabase CLI com Docker). Mapeamento para os tipos atuais
do front em `agenda-repository.ts`: `Servico.id` ⇄ `servicos.slug`; `preco` ⇄
`preco_centavos`; `categoria` ⇄ `categorias_servico.nome`; `Janela` ⇄
`expediente.hora_inicio/hora_fim`; `Reserva` e `Cupom` deixam de existir no front (o servidor
devolve só horários livres e a prévia de preço); `Dados` ⇄ `options.data` do `signUp`.
