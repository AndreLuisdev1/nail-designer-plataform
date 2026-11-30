-- Tabelas do núcleo (agenda e cadastro). Cupons, solicitações, feedbacks e portfólio ficam para outras fatias.
-- RLS ligada em todas e nenhuma política: nega tudo até a tarefa das políticas.

create table public.configuracoes (
  id boolean primary key default true check (id),
  intervalo_min smallint not null default 15 check (intervalo_min >= 0 and intervalo_min <= 120),
  passo_min smallint not null default 30 check (passo_min >= 5 and passo_min <= 240),
  antecedencia_min integer not null default 120 check (antecedencia_min >= 0 and antecedencia_min <= 20160),
  dias_abertos smallint not null default 30 check (dias_abertos >= 1 and dias_abertos <= 180),
  prazo_cancelamento_horas smallint not null default 48 check (prazo_cancelamento_horas >= 0 and prazo_cancelamento_horas <= 720),
  max_agendamentos_futuros smallint not null default 3 check (max_agendamentos_futuros >= 1 and max_agendamentos_futuros <= 20),
  max_tentativas_cupom_hora smallint not null default 10 check (max_tentativas_cupom_hora >= 1 and max_tentativas_cupom_hora <= 100),
  moderacao_previa_feedback boolean not null default false,
  versao_termos text not null default 'rascunho-2026-11-28' check (char_length(versao_termos) between 1 and 40),
  versao_privacidade text not null default 'rascunho-2026-11-28' check (char_length(versao_privacidade) between 1 and 40),
  atualizado_em timestamptz not null default now()
);
comment on table public.configuracoes is 'Linha única com as regras gerais da agenda (RF-20, RF-26). Mudanças valem para agendamentos NOVOS; os existentes guardam os valores da época.';
alter table public.configuracoes enable row level security;
-- decisão de 30/11: moderação prévia ligada (sem efeito até a fatia de feedback)
insert into public.configuracoes (moderacao_previa_feedback) values (true);

create table public.categorias_servico (
  id smallint generated always as identity primary key,
  nome text not null unique check (char_length(btrim(nome)) between 2 and 40),
  ordem smallint not null default 0
);
alter table public.categorias_servico enable row level security;

create table public.servicos (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 40),
  nome text not null check (char_length(btrim(nome)) between 2 and 80),
  nome_curto text not null check (char_length(btrim(nome_curto)) between 1 and 20),
  descricao text not null default '' check (char_length(descricao) <= 500),
  duracao_min smallint not null check (duracao_min >= 5 and duracao_min <= 720),
  preco_centavos integer not null check (preco_centavos >= 0 and preco_centavos <= 10000000),
  categoria_id smallint not null references public.categorias_servico (id) on delete restrict,
  ordem smallint not null default 0,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
comment on table public.servicos is 'Serviços (RF-01, RF-22). Desativar = ativo=false; nunca apagar serviço com histórico (FK restrict).';
alter table public.servicos enable row level security;

create table public.expediente (
  id smallint generated always as identity primary key,
  dia_semana smallint not null check (dia_semana >= 0 and dia_semana <= 6),
  hora_inicio time not null check (extract(second from hora_inicio) = 0),
  hora_fim time not null check (extract(second from hora_fim) = 0),
  check (hora_fim > hora_inicio)
);
comment on table public.expediente is 'Janelas de atendimento por dia da semana, hora local de São Paulo (RF-20). Não há FK de agendamentos para cá: mudar o expediente nunca apaga agendamentos.';
alter table public.expediente enable row level security;

create table public.bloqueios (
  id uuid primary key default gen_random_uuid(),
  inicio timestamptz not null,
  fim timestamptz not null,
  motivo text check (char_length(motivo) <= 200),
  criado_em timestamptz not null default now(),
  criado_por uuid,
  check (fim > inicio)
);
comment on table public.bloqueios is 'Bloqueios pontuais: férias, feriados, compromissos (RF-21). Dia inteiro = da meia-noite local à meia-noite seguinte. Só a admin lê (o motivo é privado).';
alter table public.bloqueios enable row level security;

create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  origem origem_cliente not null,
  nome text check (nome is null or char_length(btrim(nome)) between 2 and 80),
  email text check (email is null or (char_length(email) <= 254 and position('@' in email) > 1)),
  celular text check (celular is null or celular ~ '^[1-9][0-9]{9,10}$'),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  anonimizado_em timestamptz,
  constraint clientes_anonimizada_sem_dados check (
    anonimizado_em is null or (user_id is null and nome is null and email is null and celular is null)),
  constraint clientes_manual_tem_nome check (anonimizado_em is not null or origem = 'cadastro' or nome is not null)
);
comment on table public.clientes is 'Dados pessoais mínimos (RNF-04): nome, e-mail, celular. Celular só em dígitos, com DDD, sem +55.';
alter table public.clientes enable row level security;

create table public.consentimentos (
  id bigint generated always as identity primary key,
  cliente_id uuid not null references public.clientes (id) on delete cascade,
  tipo tipo_consentimento not null,
  concedido boolean not null,
  versao_documento text check (versao_documento is null or char_length(versao_documento) <= 40),
  registrado_em timestamptz not null default now(),
  check (tipo = 'promocoes_email' or (concedido and versao_documento is not null))
);
comment on table public.consentimentos is 'RF-10 (aceite de termos/privacidade com data/hora e versão) e RNF-05 (promoções: opcional, revogável). Só se insere; nunca se edita.';
alter table public.consentimentos enable row level security;

create table public.agendamentos (
  id uuid primary key default gen_random_uuid(),
  grupo_id uuid not null, -- preenchido por trigger (padrão = id)
  substitui_id uuid references public.agendamentos (id) on delete restrict,
  cliente_id uuid not null references public.clientes (id) on delete restrict,
  servico_id uuid not null references public.servicos (id) on delete restrict,
  inicio timestamptz not null,
  duracao_min smallint not null check (duracao_min >= 5 and duracao_min <= 720),
  intervalo_min smallint not null check (intervalo_min >= 0 and intervalo_min <= 120),
  fim timestamptz not null, -- preenchido por trigger
  fim_com_intervalo timestamptz not null, -- preenchido por trigger
  status status_agendamento not null default 'confirmado',
  origem origem_agendamento not null,
  preco_centavos integer not null check (preco_centavos >= 0),
  desconto_centavos integer not null default 0,
  valor_final_centavos integer generated always as (preco_centavos - desconto_centavos) stored,
  prazo_cancelamento_horas smallint not null check (prazo_cancelamento_horas >= 0 and prazo_cancelamento_horas <= 720),
  criado_por uuid,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  constraint agendamentos_desconto_valido check (desconto_centavos >= 0 and desconto_centavos <= preco_centavos),
  constraint agendamentos_fim_coerente check (fim > inicio and fim_com_intervalo >= fim),
  constraint agendamentos_pendente_tem_original check (status <> 'reagendamento_pendente' or substitui_id is not null)
);
comment on table public.agendamentos is 'Cada linha é um horário. Reagendar cria NOVA linha (substitui_id → original, mesmo grupo_id) que ocupa a agenda enquanto aguarda aprovação (RF-14). Preço, duração, intervalo, desconto e prazo são copiados na criação (RF-20: mudanças posteriores não afetam).';
alter table public.agendamentos enable row level security;

create table public.historico_status (
  id bigint generated always as identity primary key,
  agendamento_id uuid not null references public.agendamentos (id) on delete cascade,
  status_anterior status_agendamento,
  status_novo status_agendamento not null,
  alterado_por uuid,
  motivo text check (char_length(motivo) <= 500),
  alterado_em timestamptz not null default now()
);
comment on table public.historico_status is 'Trilha de auditoria das mudanças de status (preenchida por trigger). Só a admin lê.';
alter table public.historico_status enable row level security;
