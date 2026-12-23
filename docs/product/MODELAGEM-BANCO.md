# Modelagem do banco: Agenda da Rachel

Estado em 19/12/2026. O banco é um projeto Supabase com PostgreSQL 17. O site Nuxt, que é estático, fala com ele pela API de dados (tabelas com RLS e funções).

A fonte de verdade são as 25 migrações em `supabase/migrations/`. Este documento resume o que elas fazem e por quê. O dicionário de colunas está em `supabase/migrations/20261201000200_tabelas.sql` (cada tabela tem comentário) e em `20261202000100_faixas_atendimento.sql`.

RLS (Row Level Security) é a regra do Postgres que filtra, por quem consulta, as linhas que uma tabela devolve.

Fora deste documento, porque ainda não existe no banco: cancelamento e reagendamento pela cliente, imagens nas avaliações e dashboard. A coluna `moderacao_previa_feedback` de `configuracoes` existe e não tem efeito: todo feedback nasce `pendente`, ligada ou não. Cupons saíram dos planos: a migração `20261207000200_sem_cupom.sql` apaga a coluna `max_tentativas_cupom_hora`.

## 1. Princípios

1. **O banco é a última linha de defesa.** Toda regra que protege dado ou agenda vale no servidor: constraint, RLS ou função. O site só melhora a experiência.
2. **Três camadas.** Constraints (a sobreposição de horários é impossível por `EXCLUDE`), RLS em todas as tabelas do schema `public`, e funções para tudo que muda agenda, dados pessoais ou consentimento.
3. **A cliente não escreve direto em tabela sensível.** `agendamentos`, `clientes`, `consentimentos`, `historico_status` e `feedbacks` não têm INSERT, UPDATE nem DELETE para `authenticated`; só funções. A administradora escreve direto apenas em `configuracoes` (colunas de regra), `categorias_servico`, `servicos`, `faixas_atendimento` (de hoje em diante), `bloqueios`, `portfolio_itens` e `contato` (só UPDATE).
4. **Administradora = linha em `private.admins` + sessão `aal2`** (TOTP concluído), e o TOTP precisa ter sido digitado nos últimos 7 dias (`private.eh_admin()`, migração `20261202000400_`). Apagar a linha corta o acesso na hora, sem esperar o token vencer.
5. **`SECURITY DEFINER` fora do schema exposto.** A lógica fica em `private.*` (`SECURITY DEFINER`, `search_path = ''`). O schema `public` só tem "envelopes" `SECURITY INVOKER` de uma linha que chamam a função de mesmo nome. `EXECUTE` é revogado de `PUBLIC` e concedido caso a caso. A recomendação de não deixar função `DEFINER` em schema exposto é da documentação do Supabase.
6. **Fotografia do agendamento.** Preço, duração, intervalo entre atendimentos e prazo de cancelamento são copiados para a linha do agendamento. Mudar o catálogo ou as regras não altera o passado.
7. **Fuso único `America/Sao_Paulo`** (RNF-22). Instantes ficam em `timestamptz`; data e hora locais só nas bordas (entrada `p_data` + `p_hora`, saída `hora` como `HH:MM`), sempre com `at time zone 'America/Sao_Paulo'`. Os testes rodam com a sessão em `UTC` e em `Pacific/Kiritimati` (UTC+14) e dão o mesmo resultado.
8. **Nomes em português, `snake_case`, sem acento.**
9. **Coleta mínima** (RNF-04): nome, e-mail e celular.

## 2. Diagrama entidade-relacionamento

```mermaid
erDiagram
  AUTH_USERS ||--o| CLIENTES : "user_id (on delete set null)"
  AUTH_USERS ||--o| ADMINS : "private.admins"
  CATEGORIAS_SERVICO ||--o{ SERVICOS : categoria_id
  CLIENTES ||--o{ AGENDAMENTOS : cliente_id
  SERVICOS ||--o{ AGENDAMENTOS : servico_id
  AGENDAMENTOS ||--o| AGENDAMENTOS : "substitui_id"
  AGENDAMENTOS ||--o{ HISTORICO_STATUS : agendamento_id
  CLIENTES ||--o{ CONSENTIMENTOS : "histórico (só inserção)"
  AGENDAMENTOS ||--o| FEEDBACKS : agendamento_id
  CLIENTES ||--o{ FEEDBACKS : cliente_id

  CONFIGURACOES { boolean id PK "linha única" smallint intervalo_min smallint passo_min int antecedencia_min smallint dias_abertos smallint prazo_cancelamento_horas smallint max_agendamentos_futuros }
  CATEGORIAS_SERVICO { smallint id PK text nome UK smallint ordem }
  SERVICOS { uuid id PK text slug UK text nome text nome_curto smallint duracao_min int preco_centavos bool ativo bool mostrar_duracao }
  FAIXAS_ATENDIMENTO { bigint id PK date data time hora_inicio time hora_fim }
  BLOQUEIOS { uuid id PK timestamptz inicio timestamptz fim text motivo }
  CLIENTES { uuid id PK uuid user_id UK origem_cliente origem text nome text email text celular timestamptz anonimizado_em }
  CONSENTIMENTOS { bigint id PK uuid cliente_id FK tipo_consentimento tipo bool concedido text versao_documento timestamptz registrado_em }
  AGENDAMENTOS { uuid id PK uuid grupo_id uuid substitui_id FK uuid cliente_id FK uuid servico_id FK timestamptz inicio timestamptz fim timestamptz fim_com_intervalo status_agendamento status origem_agendamento origem int preco_centavos int desconto_centavos int valor_final_centavos "gerada" }
  HISTORICO_STATUS { bigint id PK uuid agendamento_id FK status_agendamento status_anterior status_agendamento status_novo uuid alterado_por text motivo }
  FEEDBACKS { uuid id PK uuid agendamento_id FK uuid cliente_id FK smallint nota text comentario bool autoriza_publicacao text nome_exibicao feedback_status status }
  PORTFOLIO_ITENS { uuid id PK text titulo text descricao text imagem_path UK int ordem bool ativo }
  CONTATO { boolean id PK "linha única" text whatsapp text instagram text email text endereco_linha1 text endereco_linha2 text observacao }
```

`private.admins` (quem é administradora) fica fora da API de dados. `portfolio_itens` e `contato` não se ligam a outras tabelas: `imagem_path` aponta para um arquivo do bucket `portfolio` do Storage.

## 3. Tabelas

O papel de cada tabela e as regras que não cabem num tipo de coluna:

- **`configuracoes`**: linha única (`id boolean check (id)`), criada na própria migração `20261201000200_`. Padrões: `intervalo_min` 15, `passo_min` 30, `antecedencia_min` 120, `dias_abertos` 30 (dias corridos, contando hoje), `prazo_cancelamento_horas` 48, `max_agendamentos_futuros` 3, `versao_termos` e `versao_privacidade` `rascunho-2026-11-28` (mudar a versão exige novo aceite). O painel não tem tela para ela; a mudança é por SQL.
- **`categorias_servico`** e **`servicos`**: o catálogo (RF-01, RF-22). `slug` é o identificador que vai na URL (`?servico=gel`). Desativar é `ativo = false`; apagar serviço com agendamento é impedido (FK `restrict`). `mostrar_duracao` esconde a duração do site, e a agenda continua usando `duracao_min`.
- **`faixas_atendimento`**: janelas de atendimento com data (RF-20), no lugar do antigo `expediente` fixo por dia da semana (migração `20261202000100_`, que se recusa a rodar se `expediente` tiver linhas). Sem segundos, `hora_fim > hora_inicio`, e duas faixas do mesmo dia não se sobrepõem (`EXCLUDE` com `faixa_horario`). Pausa de almoço são duas faixas. A administradora só mexe de hoje em diante.
- **`bloqueios`**: períodos `[inicio, fim)` em `timestamptz` (férias, feriado). Só a administradora lê, porque o motivo é privado. Sem tela no painel.
- **`clientes`**: uma linha por pessoa atendida. Com conta (`user_id` preenchido, criada pelo gatilho do Auth) ou manual (`origem = 'manual'`, sem conta, criada pela Rachel). O celular é normalizado: só dígitos, DDD + número, sem +55. Ao excluir a conta, a linha vira anônima (nome, e-mail, celular e `user_id` nulos, `anonimizado_em` preenchido), para os agendamentos continuarem apontando para algo e o faturamento se manter.
- **`consentimentos`**: histórico só de inserção. Cada aceite ou revogação é uma linha com data, hora e versão do documento. O estado atual é a linha mais recente de cada tipo (RNF-05).
- **`agendamentos`**: cada linha é um horário. `fim` e `fim_com_intervalo` são preenchidos por gatilho (somar `timestamptz + interval` não pode ser coluna gerada). `valor_final_centavos` é coluna gerada (`preco - desconto`). `grupo_id` liga um agendamento aos seus reagendamentos e nunca muda depois de criado. Hoje todo agendamento tem `grupo_id = id`, porque nada cria reagendamento ainda.
- **`historico_status`**: trilha de auditoria de cada mudança de status (quem, quando, motivo), preenchida por gatilho.
- **`feedbacks`**: a avaliação de um atendimento concluído, com `agendamento_id` único (uma por atendimento). Tem nota de 1 a 5, comentário opcional de até 500 caracteres, `autoriza_publicacao` e `nome_exibicao` (só o primeiro nome, até 20 caracteres, e só se a cliente autorizou). O `status` (`feedback_status`) nasce `pendente`. As chaves para `agendamentos` e `clientes` são `on delete restrict`. A cliente cria por `enviar_feedback`; só a administradora muda o status, por `admin_moderar_feedback`. O site público não lê a tabela: usa `feedbacks_publicados()`, que devolve as 12 mais recentes entre as aprovadas, autorizadas e com nome.
- **`portfolio_itens`**: as fotos do portfólio. `imagem_path` é `<uuid>.webp` ou `<uuid>.jpg` (checado por expressão regular), único, e aponta para o arquivo no bucket `portfolio` do Storage. `titulo` tem de 1 a 80 caracteres, `descricao` até 300, `ordem` define a fila e `ativo = false` esconde a foto do site. `trabalho` (uuid, migração `20261218000100_`) junta as fotos da mesma unha: cada foto nasce com um valor próprio, e o painel junta uma foto a outro trabalho copiando o dele. Não há tabela de trabalhos; o site mostra o trabalho pelo título da primeira foto na ordem.
- **`contato`**: linha única (`id boolean check (id)`) com `whatsapp` (DDD + número, sem +55), `instagram` (só o usuário, sem @), `email` (opcional), `endereco_linha1`, `endereco_linha2` e `observacao` (opcional). A migração cria a linha com o que já estava publicado no site e o e-mail vazio. Ninguém insere nem apaga: a administradora só faz UPDATE.

## 4. Tipos

| Tipo | Valores | Observação |
|---|---|---|
| `status_agendamento` | `confirmado`, `reagendamento_pendente`, `concluido`, `faltou`, `cancelado`, `reagendado`, `recusado` | Nasceu completo, para o reagendamento não precisar de `alter type`. Hoje só aparecem `confirmado`, `concluido`, `faltou` e `cancelado`. |
| `origem_agendamento` | `site`, `manual` | `manual` é a reserva que a Rachel faz pelo painel (RF-23) |
| `origem_cliente` | `cadastro`, `manual` | Ficha criada pelo Auth ou pela Rachel |
| `tipo_consentimento` | `termos_uso`, `politica_privacidade`, `promocoes_email` | RF-10, RNF-05 |
| `feedback_status` | `pendente`, `aprovado`, `oculto` | Só `aprovado` chega ao site. Anonimizar a conta deixa o feedback `oculto` |

`faixa_horario` é um tipo de intervalo (range) sobre `time`, usado só nas constraints das faixas.

## 5. Status do agendamento

Transições que `admin_alterar_status` aceita. Qualquer outra dá `TRANSICAO_INVALIDA`.

| De | Para |
|---|---|
| `confirmado` | `cancelado`, `concluido`, `faltou` |
| `concluido` | `faltou`, `confirmado` |
| `faltou` | `concluido`, `confirmado` |
| `cancelado` | `confirmado` (só se o horário continuar livre) |

- `concluido` e `faltou` só valem depois do início do horário.
- Reativar (`confirmado`) um agendamento de ficha anonimizada é recusado: o horário ficaria sem dono.
- `criar_agendamento` e `admin_criar_agendamento` criam já como `confirmado`.
- `confirmado` com `fim` no passado vira `concluido` sozinho, a cada 10 minutos (rotina `pg_cron`, seção 9). A Rachel ainda troca para `faltou`.
- Ocupam a agenda: `confirmado`, `reagendamento_pendente` e `concluido`.

## 6. Constraints e concorrência

```sql
alter table public.agendamentos add constraint agendamentos_sem_sobreposicao
  exclude using gist (grupo_id with <>, tstzrange(inicio, fim_com_intervalo, '[)') with &&)
  where (status in ('confirmado', 'reagendamento_pendente', 'concluido'));
```

- O intervalo `tstzrange(inicio, fim_com_intervalo)` inclui a folga depois de cada atendimento (15 min por padrão). Como as duas linhas carregam o próprio intervalo, a folga vale dos dois lados.
- `grupo_id with <>` (precisa de `btree_gist`) deixa um futuro reagendamento encostar no próprio original, mas nunca no de outra pessoa.
- Índices únicos parciais: no máximo um `confirmado` e um `reagendamento_pendente` por `grupo_id`.
- **Duas barreiras.** As funções que mexem na agenda pegam `pg_advisory_xact_lock(private.chave_agenda())` e por isso se enfileiram. Se alguém escrever por fora delas, a `EXCLUDE` barra com `23P01`. `npm run db:concorrencia` prova as duas, cada uma sozinha.
- Isolamento `READ COMMITTED` (o padrão): a espera no lock faz a segunda transação enxergar o que a primeira gravou.

## 7. Segurança: RLS e grants

Legenda: **admin** = `private.eh_admin()` (linha em `private.admins` + `aal2` + TOTP dos últimos 7 dias). **própria** = `cliente_id = private.meu_cliente_id()` ou `user_id = auth.uid()`. Toda política declara o papel (`to anon`, `to authenticated`) e embrulha as funções em `(select ...)`.

| Tabela | `anon` | `authenticated` (cliente) | Admin |
|---|---|---|---|
| `configuracoes` | SELECT | SELECT | UPDATE só nas colunas de regra |
| `categorias_servico` | SELECT | SELECT | tudo |
| `servicos` | SELECT dos ativos | SELECT dos ativos e dos que estão no próprio histórico | tudo |
| `faixas_atendimento` | SELECT | SELECT | tudo, só de hoje em diante |
| `bloqueios` | nada | nada | tudo |
| `clientes` | nada | SELECT da própria; escrita só por função | SELECT de todas |
| `consentimentos` | nada | SELECT dos próprios; escrita só por função | SELECT |
| `agendamentos` | nada | SELECT dos próprios; escrita só por função | SELECT; escrita só por função |
| `historico_status` | nada | nada | SELECT |
| `feedbacks` | nada (só `feedbacks_publicados()`) | SELECT dos próprios; escrita só por função | SELECT; status só por função |
| `portfolio_itens` | SELECT dos ativos | SELECT dos ativos | tudo |
| `contato` | SELECT | SELECT | UPDATE nas colunas de dados (sem INSERT nem DELETE) |

Views (todas `security_invoker = true`, só para `authenticated`):

- `meus_agendamentos`: os da própria cliente, com `prazo_limite` e `avaliado` (já existe feedback desse atendimento).
- `agenda_admin`: nome, celular e e-mail junto de cada agendamento. Para quem não é admin, a RLS das tabelas devolve só as próprias linhas.
- `resumo_clientes`: cliente, contato, total de agendamentos e último.
- `feedbacks_admin`: cada feedback com o nome da cliente, o serviço e o início do atendimento, para a tela de moderação. Também respeita a RLS das tabelas.

Outros pontos:

- Anon e authenticated têm só `USAGE` em `private` e `EXECUTE` pontual.
- **Storage:** o bucket `portfolio` é público (a foto sai por endereço direto, sem sessão), com limite de 1 MB e só `image/webp` e `image/jpeg`. A política `portfolio_arquivos_admin`, em `storage.objects`, deixa só a administradora (`private.eh_admin()`) escrever nele.
- **Celular (RNF-03)**: só sai em `clientes` (própria ou admin), `agenda_admin`, `resumo_clientes` e `exportar_meus_dados`. `horarios_disponiveis` nunca devolve dado pessoal (testado).
- O teste `060_rls.sql` confere o conjunto exato de privilégios de cada papel, então uma tabela, função ou permissão nova que escape da matriz derruba o teste.

## 8. Funções chamadas pela API

Erros de negócio têm SQLSTATE `P0001`, `message` com um código estável e `detail` com a frase para a cliente. No supabase-js: `error.message` e `error.details`. Acesso negado: `42501`, `ACESSO_NEGADO`.

### 8.1 Públicas

| Função | Retorno | Regras |
|---|---|---|
| `horarios_disponiveis(p_servico_id, p_de = null, p_ate = null)` | `data`, `hora` (`HH:MM`), `inicio` | Do dia de hoje até o último dia aberto (`dias_abertos` dias corridos). Gera inícios de `passo_min` em `passo_min` dentro de cada faixa do dia, enquanto `início + duração` cabe na faixa. Descarta o que começa antes de agora + antecedência, o que toca um bloqueio e o que colide com quem ocupa a agenda (folga incluída). Serviço inativo ou inexistente devolve 0 linhas. |
| `feedbacks_publicados()` | `id`, `nota`, `comentario`, `nome_exibicao`, `criado_em` | As 12 mais recentes com `status = 'aprovado'`, `autoriza_publicacao` e nome preenchido. Chamável por `anon` e `authenticated`; a tabela não é. |

### 8.2 Cliente logada

| Função | Regras e erros |
|---|---|
| `criar_agendamento(p_servico_id, p_data, p_hora, p_preco_centavos)` | Pega o lock da agenda e confere, nesta ordem: `NAO_AUTENTICADA` (sem sessão, sessão anônima ou conta banida), `DADOS_INCOMPLETOS` (sem ficha, nome ou celular), `EMAIL_NAO_CONFIRMADO`, `ACEITE_PENDENTE` (versão vigente dos termos e da privacidade), `SERVICO_INDISPONIVEL`, `PRECO_ALTERADO` (o preço que a cliente viu não é mais o do serviço; o parâmetro é opcional e nulo não confere), `LIMITE_AGENDAMENTOS` (futuros confirmados ≥ máximo), `HORARIO_INDISPONIVEL` (não está nos horários livres, ou perdeu a corrida). Nasce `confirmado`, origem `site`, com a fotografia de preço, duração, intervalo e prazo. |
| `aceitar_termos_vigentes()` | Grava o aceite das versões atuais só do documento cujo último aceite não é da versão vigente. |
| `definir_consentimento_promocoes(p_concedido)` | Nova linha no histórico (concede ou revoga). |
| `atualizar_meus_dados(p_nome, p_celular)` | Valida e normaliza (`NOME_INVALIDO`, `CELULAR_INVALIDO`). É a única que cria a ficha que faltar. O e-mail não muda aqui. |
| `exportar_meus_dados()` | Portabilidade (LGPD, art. 18): `cliente`, `conta`, `consentimentos`, `agendamentos`, `feedbacks`. O site não tem mais o botão "Baixar meus dados" (decisão da 1.1); a função continua no banco, e a cópia sai por pedido à Rachel. |
| `enviar_feedback(p_agendamento_id, p_nota, p_comentario, p_autoriza)` | Só para atendimento da própria cliente com status `concluido` (`FEEDBACK_NAO_PERMITIDO`). Erros: `NOTA_INVALIDA` (fora de 1 a 5), `COMENTARIO_LONGO` (mais de 500), `FEEDBACK_JA_ENVIADO`. Apara o comentário e guarda vazio como nulo. Com autorização, grava o primeiro nome (até 20 caracteres, ou "Cliente" se não houver); sem ela, nome nulo. Nasce `pendente`. A janela de 30 dias é só do site: o banco aceita qualquer atendimento concluído. |

### 8.3 Administradora

Todas exigem `private.eh_admin()` e respondem `42501 ACESSO_NEGADO` caso contrário.

| Função | Regras |
|---|---|
| `admin_criar_agendamento(p_servico_id, p_data, p_hora, p_cliente_id, p_nome, p_celular, p_email, p_preco_centavos)` | RF-23. Cliente existente ou ficha manual nova (nunca os dois: `CLIENTE_AMBIGUO`). Preço combinado entre 0 e R$ 100.000 substitui o do serviço. Aceita horário no passado, fora da grade, fora das faixas e dentro de bloqueio; nunca a sobreposição (`HORARIO_INDISPONIVEL`). |
| `admin_alterar_status(p_agendamento_id, p_status, p_motivo)` | Transições da seção 5. O motivo (até 500 caracteres) vai para `historico_status`. |
| `admin_atualizar_cliente_manual(p_cliente_id, p_nome, p_celular, p_email)` | Só ficha manual (`FICHA_COM_CONTA` nas outras). |
| `admin_vincular_cliente(p_cliente_manual_id, p_cliente_conta_id)` | Move os agendamentos da ficha manual para a conta e apaga a ficha manual. Nunca automático por e-mail. O painel ainda não tem tela para isso. |
| `admin_anonimizar_ficha_manual(p_cliente_id)` | Anonimiza ficha manual a pedido da cliente (LGPD, art. 18) e cancela os horários futuros. Recusa ficha com conta. |
| `admin_substituir_faixas(p_de, p_ate, p_faixas jsonb)` | Troca as faixas de um período numa transação só ("copiar a semana anterior"). Só de hoje em diante (`FAIXA_PASSADA`). |
| `admin_moderar_feedback(p_id, p_status)` | Muda o status do feedback (`FEEDBACK_NAO_ENCONTRADO`). `aprovado` só vale se a cliente autorizou e o nome ainda existe; senão, `SEM_AUTORIZACAO`. |

### 8.4 Apoio ao painel e às Edge Functions

| Função | Quem | Para quê |
|---|---|---|
| `sou_admin()` | `authenticated` | O painel pergunta se a sessão é de administradora |
| `e_admin_cadastrada()` | `authenticated` | Diz, já na senha (`aal1`), se a conta está em `private.admins`, para a cliente comum não ser levada a ativar TOTP. Não é checagem de autorização. |
| `conta_da_ficha_para_redefinir(p_cliente)` | só `service_role` | Devolve o `user_id` da ficha, e nada se a ficha for de administradora, sem conta ou anonimizada |
| `anonimizar_conta(p_user_id)` | só `service_role` | Uso administrativo. A função `excluir-conta` não a chama. Ela bane a conta com `banned_until` daqui a 100 anos (finito, porque o GoTrue falha com `infinity`). |

## 9. Gatilhos

| Gatilho | Tabela | O que faz |
|---|---|---|
| `*_atualizado_em` | `configuracoes`, `servicos`, `clientes`, `agendamentos`, `feedbacks`, `portfolio_itens`, `contato` | `atualizado_em = now()` |
| `agendamentos_derivados` | `agendamentos` (antes) | `grupo_id` padrão = `id` (e fixo no UPDATE); calcula `fim` e `fim_com_intervalo` |
| `agendamentos_historico` | `agendamentos` (depois) | Grava `historico_status`; o motivo vem de `app.motivo_status`, que as funções definem |
| `ao_criar_usuario` | `auth.users` (depois de INSERT) | Cria a ficha a partir de `raw_user_meta_data` saneado (o usuário controla esse campo; só `nome`, `celular`, `aceite_termos` e `aceite_promocoes` são lidos). Grava os aceites com a versão vigente. Ignora login anônimo e nunca derruba o cadastro. |
| `ao_atualizar_email` | `auth.users` | Copia o e-mail confirmado para `clientes` |
| `clientes_desvinculado` | `clientes` | Quando a usuária é apagada do Auth, a FK `ON DELETE SET NULL` zera o `user_id` e o gatilho anonimiza a ficha e cancela os horários futuros, na mesma transação |
| `clientes_anonimizada_limpa_historico` | `clientes` | Ficha anonimizada: apaga os motivos escritos à mão do histórico e deixa os dois fixos do sistema (`conta excluída`, `ficha apagada a pedido`) |
| `clientes_anonimizada_limpa_feedbacks` | `clientes` | Ficha anonimizada: zera `comentario` e `nome_exibicao` dos feedbacks dela e os deixa `oculto`. A nota fica, sem identificação |

**Rotina agendada.** A migração `20261206000200_` liga a extensão `pg_cron` e agenda `concluir-atendimentos` com `*/10 * * * *`. A rotina chama `private.concluir_atendimentos_passados()`, que pega o lock da agenda e muda de `confirmado` para `concluido` toda reserva com `fim <= now()`. O histórico registra `alterado_por` nulo e o motivo `atendimento concluído automaticamente`. Nenhum papel da API executa a função. No projeto hospedado, a extensão precisa estar habilitada em Database, Extensions.

## 10. Edge Functions

Ficam em `supabase/functions/`, com o código separado em `handler.ts` (testável no vitest, com dependências injetadas) e `index.ts`. As duas rodam com `verify_jwt: false` em `supabase/config.jsonc` e conferem o token por conta própria.

1. **`excluir-conta`** (RF-16): confere o token da cliente (`auth.getUser`) e chama `auth.admin.deleteUser`. Só isso. A FK `ON DELETE SET NULL` dispara `clientes_desvinculado`, que anonimiza a ficha e cancela os futuros na mesma transação. Se o `deleteUser` falhar, nada mudou e a cliente pode tentar de novo (chamar `anonimizar_conta` antes baniria a conta e travaria a nova tentativa).
2. **`redefinir-senha`**: a Rachel pede pelo painel. A função confere com `sou_admin()` que quem chama é administradora com `aal2`, pega a conta com `conta_da_ficha_para_redefinir`, gera uma senha provisória de 16 caracteres, troca a senha (`auth.admin.updateUserById`) e devolve a senha uma vez, com `Cache-Control: no-store`. O log guarda só o id da ficha. A função não encerra sessões por conta própria: ela conta com o Auth encerrá-las ao trocar a senha, o que um teste prova no Supabase local e está a confirmar no projeto hospedado.

Segredos ficam só em variáveis de ambiente do Supabase (RNF-06).

## 11. Migrações

| # | Arquivo | Conteúdo |
|---|---|---|
| 1 | `20261201000100_extensoes_e_tipos.sql` | `btree_gist`, schema `private`, revogação de privilégios padrão, tipos, `private.fuso`, `hoje` e `chave_agenda` |
| 2 | `20261201000200_tabelas.sql` | tabelas e checks (inclui o `expediente` antigo) |
| 3 | `20261201000300_constraints_indices.sql` | `EXCLUDE`, índices únicos parciais, índices |
| 4 | `20261201000400_triggers.sql` | gatilhos, inclusive os de `auth.users` |
| 5 | `20261201000500_horarios.sql` | `slots_livres`, `ultimo_dia_aberto`, `horarios_disponiveis` |
| 6 | `20261201000600_agendar.sql` | `meu_cliente_id`, `criar_agendamento` |
| 7 | `20261201000650_agendamentos_grupo_fixo.sql` | `grupo_id` não muda no UPDATE |
| 8 | `20261201000700_cliente.sql` | funções da cliente e `anonimizar_conta` |
| 9 | `20261201000800_rls_e_views.sql` | `private.admins`, `eh_admin`, grants, políticas, views |
| 10 | `20261201000900_admin.sql` | funções da administradora (criar agendamento, status, ficha manual, vínculo) |
| 11 | `20261201001000_desvinculo_cancela_futuros.sql` | o desvínculo também cancela os horários futuros; `criar_agendamento` recusa conta banida |
| 12 | `20261202000100_faixas_atendimento.sql` | `faixas_atendimento` no lugar de `expediente` |
| 13 | `20261202000200_servico_mostrar_duracao.sql` | `servicos.mostrar_duracao` e `sou_admin()` |
| 14 | `20261202000300_admin_anonimizar_ficha.sql` | `admin_anonimizar_ficha_manual` |
| 15 | `20261202000400_e_admin_cadastrada.sql` | `e_admin_cadastrada` e o limite de 7 dias do TOTP em `eh_admin` |
| 16 | `20261202000500_admin_substituir_faixas.sql` | `admin_substituir_faixas` |
| 17 | `20261205000100_redefinir_senha_sem_admin.sql` | `conta_da_ficha_para_redefinir` |
| 18 | `20261205000200_historico_sem_motivo_na_anonimizacao.sql` | `clientes_anonimizada_limpa_historico` |
| 19 | `20261206000100_motivo_ignorado_em_ficha_anonimizada.sql` | `admin_alterar_status` não grava o motivo digitado quando a ficha já está anonimizada |
| 20 | `20261206000200_concluir_atendimentos_sozinho.sql` | `pg_cron`, `private.concluir_atendimentos_passados()` e a rotina `concluir-atendimentos` |
| 21 | `20261206000300_feedbacks.sql` | tipo `feedback_status`, tabela `feedbacks`, `enviar_feedback`, `admin_moderar_feedback`, `feedbacks_publicados`, view `feedbacks_admin`, coluna `avaliado` em `meus_agendamentos`, feedbacks na exportação e o gatilho de anonimização |
| 22 | `20261207000100_portfolio_e_contato.sql` | tabelas `portfolio_itens` e `contato`, bucket `portfolio` do Storage e a política de escrita da administradora |
| 23 | `20261207000200_sem_cupom.sql` | apaga a coluna `max_tentativas_cupom_hora` de `configuracoes` (cupons saíram dos planos) |
| 24 | `20261218000100_portfolio_trabalho.sql` | coluna `portfolio_itens.trabalho` (uuid), que junta as fotos da mesma unha |
| 25 | `20261223000100_agendar_confere_preco.sql` | `criar_agendamento` recebe o preço que a cliente viu e recusa se ele mudou |

`supabase/seed.sql` (só local, nunca vai em migração) cria 3 categorias, 6 serviços de exemplo e faixas para os próximos dias. `supabase/helpers-teste.sql` cria o schema `testes`, também só do ambiente local.

Para promover a Rachel a administradora (uma vez, depois de criar a conta pelo painel do Supabase), siga o passo 12 de [docs/ops/projeto-supabase.md](../ops/projeto-supabase.md).

## 12. Testes

- **pgTAP** em `supabase/tests/`: 13 arquivos (`000` a `120`), rodados duas vezes (sessão em `UTC` e em `Pacific/Kiritimati`). Cada arquivo roda numa transação com rollback. O `db:test` recria o banco sem o seed. A contagem por arquivo está em `frontend/tests/README.md`, que contou os testes lendo os arquivos, sem executá-los. O `100` consulta `cron.job` e o `120` consulta `storage.buckets` e `storage.objects`; o `110` cobre feedbacks e o `120`, portfólio e contato.
- **Concorrência real** (`supabase/tests/concorrencia/concorrencia.mjs`, `npm run db:concorrencia`): duas conexões simultâneas, 5 casos, sempre uma confirma.
- **Cadastro por senha** (`npm run db:cadastro`): 5 casos contra a API local, sem navegador.
- **Restauração do backup** (`npm run db:restaurar-teste`): ver [docs/ops/backup.md](../ops/backup.md).

O Supabase local não reproduz o hospedado em dois pontos: os limites de tentativa do Auth e do TOTP, e o papel `postgres` (no hospedado ele não é superusuário). Os dois estão em "Não conferido" em [docs/ops/projeto-supabase.md](../ops/projeto-supabase.md).

## 13. LGPD

- Finalidade e minimização: só nome, e-mail e celular.
- Base legal: execução de contrato (agendar) e consentimento (promoções), com histórico.
- Direitos do titular (art. 18): acesso e portabilidade (`exportar_meus_dados`), correção (`atualizar_meus_dados`), revogação (`definir_consentimento_promocoes`) e eliminação (`excluir-conta`; para ficha manual, `admin_anonimizar_ficha_manual`).
- Na exclusão ficam só dados não pessoais necessários ao negócio: data, serviço e valor do atendimento. Motivos digitados à mão são apagados do histórico.
- Avaliações: o nome público é só o primeiro nome, e só entra se a cliente autorizar. Na exclusão da conta, o comentário e o nome somem, a avaliação fica oculta e a nota continua sem identificação. A exportação de dados leva as avaliações.
- Os registros de acesso do Auth (`auth.audit_log_entries`) guardam o e-mail, e a exclusão da conta não os apaga. O prazo de limpeza está em aberto (passo 15 do roteiro).
- Retenção de 24 meses sem agendar: decidida e sem rotina. Ver `REQUIREMENTS.md`, "Em aberto".

## 14. Decisões e alternativas descartadas

| Decisão | Por quê | Descartado |
|---|---|---|
| Uma tabela `clientes` (com conta ou manual) e `agendamentos.cliente_id NOT NULL` | Agendamento manual (RF-23) e histórico (RF-27) no mesmo lugar; dá para anonimizar sem quebrar FK | `profiles` 1:1 com `auth.users` e campos avulsos no agendamento (dois caminhos para tudo) |
| Agendamento nasce `confirmado` | RF-12 diz "confirma"; não há aprovação de novos horários | status `pendente` inicial |
| Fotografia de preço, duração, intervalo e prazo | Mudar o catálogo não reescreve o passado | tabela de histórico de preços |
| Administradora por `private.admins` + `aal2` | Revogação imediata; nada em `user_metadata`, que a usuária controla | claim custom por hook do Auth (vale até o token expirar); `app_metadata` |
| `DEFINER` em `private` + envelope `INVOKER` em `public` | O schema exposto não tem função com privilégio | `DEFINER` direto em `public` |
| Advisory lock + `EXCLUDE` | Fila simples e barreira final | `SERIALIZABLE` com nova tentativa no cliente; lock por linha de "slot" |
| Disponibilidade calculada na hora, sem tabela de horários | Faixas e bloqueios mudam e o efeito é imediato | materializar os horários |
| Faixas com data, no lugar do horário fixo por dia da semana | Decisão do dono em 02/12/2026: a Rachel preenche semana a semana | semana padrão com ajustes |
| Consentimentos só de inserção | Prova de consentimento com data e hora (RNF-05) | colunas booleanas em `clientes` |
| `dias_abertos` em dias corridos | Mais fácil de explicar | contar só dias com atendimento |
| Limite de 3 horários futuros por conta | Anti-abuso, já que o e-mail não é verificado | sem limite |
| Prazo de cancelamento fotografado na hora do agendamento | Se a Rachel aumentar o prazo, vale só para os novos | prazo lido da configuração a cada consulta |
| Conclusão automática por `pg_cron`, a cada 10 minutos | A Rachel não marca cada atendimento: o que terminou vira `concluido`, e ela corrige só o `faltou` | marcar um a um pelo painel |
| Avaliação nasce `pendente` e só vai ao site com autorização da cliente e aprovação da Rachel | RF-15, RF-28 e o primeiro nome (RF-03); sem autorização não há nome nem caminho para o site | publicar direto |
| Contato em tabela de linha única | A Rachel muda WhatsApp, Instagram, e-mail e endereço sem publicar o site de novo | dados fixos em `marca.ts` |
| Foto recortada no navegador e enviada pronta | O banco guarda só o caminho, a proporção fica sempre em 4:5 e a imagem já sai em 960 × 1200 px (o bucket ainda recusa o que passar de 1 MB) | enviar a foto original |

## 15. Rastreabilidade

| Requisito | Onde é atendido | Teste |
|---|---|---|
| RF-01 | `servicos` (`ativo`, preço em centavos); a RLS deixa `anon` ver só os ativos | 060 |
| RF-10 | Auth (`signUp`), gatilho `ao_criar_usuario` e `consentimentos` (promoção opcional e separada) | 020, 050, `db:cadastro` |
| RF-11 | Supabase Auth, fora do modelo | `db:cadastro` e e2e |
| RF-12 | `horarios_disponiveis`, `criar_agendamento`, `EXCLUDE`, lock da agenda | 030, 040, concorrência |
| RF-13 | view `meus_agendamentos` e RLS | 060 |
| RF-02, RF-29 | `portfolio_itens` e o bucket `portfolio` | 120 e o e2e `conteudo.spec.ts` |
| RF-03 | `feedbacks_publicados()` | 110 e o e2e `feedback.spec.ts` |
| RF-15 | `feedbacks`, `enviar_feedback` (sem imagens) | 110 e o e2e `feedback.spec.ts` |
| RF-16 | `atualizar_meus_dados`, `definir_consentimento_promocoes`, `exportar_meus_dados`, `excluir-conta` e os gatilhos de desvínculo e de limpeza de feedbacks | 050, 090, 110 |
| RF-20 | `faixas_atendimento`, `admin_substituir_faixas`, `configuracoes` | 030, 060, 070 |
| RF-21 | `bloqueios` e `slots_livres` | 030 |
| RF-22 | `servicos`, `categorias_servico` (RLS da administradora) | 060 |
| RF-23 | `agenda_admin`, `admin_criar_agendamento`, `admin_alterar_status`, `concluir_atendimentos_passados` | 070, 100 |
| RF-27 | `resumo_clientes`, `admin_atualizar_cliente_manual`, `admin_vincular_cliente`, `admin_anonimizar_ficha_manual`, `redefinir-senha` | 060, 070, 080, 090 |
| RF-28 | `admin_moderar_feedback`, `feedbacks_admin` (ocultar, sem remover) | 110 e o e2e `feedback.spec.ts` |
| RNF-01 | `private.admins`, `aal2`, TOTP | 060 |
| RNF-02 | RLS e funções sem escrita direta | 060 |
| RNF-03 | colunas expostas por papel (seção 7) | 030, 060 |
| RNF-05 | `consentimentos` só de inserção | 050 |
| RNF-06 | fora do banco (variáveis de ambiente); nenhum segredo nas migrações | |
| RNF-07 | limites de tentativa do Supabase Auth (valor no projeto hospedado: a confirmar) | |
| RNF-08 | Supabase Auth guarda a senha com hash (algoritmo: a confirmar na documentação do Supabase) | |
| RNF-22 | `at time zone 'America/Sao_Paulo'`, `private.hoje()` | todos, nos dois fusos |
