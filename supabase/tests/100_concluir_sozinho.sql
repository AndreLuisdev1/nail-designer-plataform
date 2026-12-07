begin;
select plan(11);

-- Datas relativas a agora: valem em qualquer dia e nos dois fusos do banco.

insert into public.categorias_servico (nome) values ('Esmaltação');
insert into public.servicos (id, slug, nome, nome_curto, duracao_min, preco_centavos, categoria_id) values
  ('5e000000-0000-0000-0000-000000000001', 'gel', 'Gel na unha', 'Gel', 60, 12000, (select id from public.categorias_servico limit 1));
insert into public.clientes (id, origem, nome) values ('c1000000-0000-0000-0000-000000000001', 'manual', 'Ficha Fixa');
select testes.criar_usuaria('rachel@teste.local', 'Rachel Admin', '11987654329');
select testes.promover_admin((select id from auth.users where email = 'rachel@teste.local'));

create function pg_temp.reserva(p_id uuid, p_inicio timestamptz, p_status public.status_agendamento default 'confirmado') returns void
language sql as $$
  insert into public.agendamentos (id, cliente_id, servico_id, inicio, duracao_min, intervalo_min, status, origem, preco_centavos, prazo_cancelamento_horas)
  values (p_id, 'c1000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001', p_inicio, 60, 0, p_status, 'manual', 12000, 48)
$$;
create function pg_temp.status(p_id uuid) returns text language sql as $$ select status::text from public.agendamentos where id = p_id $$;

select pg_temp.reserva('a1000000-0000-0000-0000-000000000001', now() - interval '3 day');                     -- terminou há dias
select pg_temp.reserva('a1000000-0000-0000-0000-000000000002', now() - interval '30 minute');                  -- em andamento (60 min)
select pg_temp.reserva('a1000000-0000-0000-0000-000000000003', now() + interval '2 day');                      -- futuro
select pg_temp.reserva('a1000000-0000-0000-0000-000000000004', now() - interval '5 day', 'cancelado');
select pg_temp.reserva('a1000000-0000-0000-0000-000000000005', now() - interval '6 day', 'faltou');
select pg_temp.reserva('a1000000-0000-0000-0000-000000000006', now() - interval '7 day');                      -- terminou há dias

select is(private.concluir_atendimentos_passados(), 2, 'conclui só os dois confirmados que já terminaram');
select is(pg_temp.status('a1000000-0000-0000-0000-000000000001'), 'concluido', 'o que terminou há dias vira concluído');
select is(pg_temp.status('a1000000-0000-0000-0000-000000000002'), 'confirmado', 'em andamento continua confirmado');
select is(pg_temp.status('a1000000-0000-0000-0000-000000000003'), 'confirmado', 'futuro continua confirmado');
select is(pg_temp.status('a1000000-0000-0000-0000-000000000004') || pg_temp.status('a1000000-0000-0000-0000-000000000005'), 'canceladofaltou',
  'cancelado e faltou não mudam');
select is(private.concluir_atendimentos_passados(), 0, 'rodar de novo não muda nada');

select is(
  (select concat_ws('|', status_anterior, status_novo, alterado_por is null, motivo) from public.historico_status
    where agendamento_id = 'a1000000-0000-0000-0000-000000000001' and status_novo = 'concluido'),
  'confirmado|concluido|t|atendimento concluído automaticamente', 'o histórico diz que foi o sistema');

-- a Rachel ainda corrige para "faltou"
select testes.como((select id from auth.users where email = 'rachel@teste.local'), 'aal2');
select public.admin_alterar_status('a1000000-0000-0000-0000-000000000001', 'faltou');
select testes.voltar();
select is(pg_temp.status('a1000000-0000-0000-0000-000000000001'), 'faltou', 'a administradora troca concluído por faltou');

select ok(not has_function_privilege('authenticated', 'private.concluir_atendimentos_passados()', 'execute')
      and not has_function_privilege('anon', 'private.concluir_atendimentos_passados()', 'execute'),
  'a função não é chamável pelo site');
select is((select schedule from cron.job where jobname = 'concluir-atendimentos'), '*/10 * * * *', 'a rotina está agendada a cada 10 minutos');
select is((select command from cron.job where jobname = 'concluir-atendimentos'), 'select private.concluir_atendimentos_passados()', 'e chama a função');

select * from finish();
rollback;
