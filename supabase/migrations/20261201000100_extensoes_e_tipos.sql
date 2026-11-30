-- USAGE em private: só anon e authenticated (para atravessar até horarios_disponiveis_impl) e service_role (anonimizar_conta); nunca CREATE.
-- Quem tem USAGE só executa as funções que receberam EXECUTE explícito, uma a uma; o resto de private segue fechado.
create schema if not exists private;

-- Nada nasce aberto: objetos novos de public e private não herdam privilégio para anon e authenticated
-- (o Supabase local concede tudo por padrão) e funções novas não nascem executáveis por PUBLIC.
-- Cada tarefa concede só o que precisa.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
alter default privileges for role postgres in schema private revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema private revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema private revoke all on functions from anon, authenticated;
alter default privileges for role postgres revoke execute on functions from public;

-- btree_gist permite a restrição de exclusão da agenda (mesmo dia + faixas de horário que se sobrepõem)
create extension if not exists btree_gist with schema extensions;

create type status_agendamento as enum (
  'confirmado', 'reagendamento_pendente', 'concluido', 'faltou', 'cancelado', 'reagendado', 'recusado'
);
create type origem_agendamento as enum ('site', 'manual');
create type origem_cliente as enum ('cadastro', 'manual');
create type tipo_consentimento as enum ('termos_uso', 'politica_privacidade', 'promocoes_email');
create type faixa_horario as range (subtype = time);

create function private.fuso() returns text
language sql immutable set search_path = '' as $$ select 'America/Sao_Paulo'::text $$;

-- data local de São Paulo, qualquer que seja o fuso da sessão
create function private.hoje() returns date
language sql stable set search_path = '' as $$ select (now() at time zone private.fuso())::date $$;

-- chave do advisory lock que serializa a escrita na agenda
create function private.chave_agenda() returns bigint
language sql immutable set search_path = '' as $$ select 20261201::bigint $$;
