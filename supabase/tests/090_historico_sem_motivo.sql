begin;
select plan(8);

-- LGPD: o motivo é texto livre e pode citar nome ou celular. Anonimizada a ficha, só sobram os motivos fixos do sistema.
insert into public.categorias_servico (nome) values ('Esmaltação');
insert into public.servicos (id, slug, nome, nome_curto, duracao_min, preco_centavos, categoria_id) values
  ('5e000000-0000-0000-0000-000000000001', 'gel', 'Gel na unha', 'Gel', 60, 12000, (select id from public.categorias_servico limit 1));

select testes.criar_usuaria('rachel@teste.local', 'Rachel Admin', '11987654329');
select testes.criar_usuaria('ana@teste.local', 'Ana Teste', '11987654321');
select testes.criar_usuaria('bia@teste.local', 'Bia Teste', '11987654322');
select testes.criar_usuaria('caio@teste.local', 'Caio Teste', '11987654323');
select testes.promover_admin((select id from auth.users where email = 'rachel@teste.local'));
insert into public.clientes (id, origem, nome) values ('c1000000-0000-0000-0000-000000000001', 'manual', 'Ficha Manual');

-- Cada ficha: um passado cancelado com motivo livre e um futuro confirmado (o que a anonimização cancela).
create function pg_temp.cenario(p_cliente uuid, p_n int) returns void language plpgsql as $$
declare
  v_id uuid;
begin
  insert into public.agendamentos (cliente_id, servico_id, inicio, duracao_min, intervalo_min, origem, preco_centavos, prazo_cancelamento_horas)
  values (p_cliente, '5e000000-0000-0000-0000-000000000001', now() - p_n * interval '1 day', 60, 0, 'manual', 10000, 24)
  returning id into v_id;
  perform set_config('app.motivo_status', 'Fulana 11999998888 desmarcou', true);
  update public.agendamentos set status = 'cancelado' where id = v_id;
  perform set_config('app.motivo_status', '', true);
  insert into public.agendamentos (cliente_id, servico_id, inicio, duracao_min, intervalo_min, origem, preco_centavos, prazo_cancelamento_horas)
  values (p_cliente, '5e000000-0000-0000-0000-000000000001', now() + p_n * interval '1 day', 60, 0, 'manual', 10000, 24);
end $$;

create function pg_temp.ficha(p_email text) returns uuid language sql stable as $$
  select c.id from public.clientes c join auth.users u on u.id = c.user_id where u.email = p_email
$$;
create function pg_temp.motivos(p_cliente uuid) returns text[] language sql stable as $$
  select coalesce(array_agg(h.motivo order by h.motivo) filter (where h.motivo is not null), '{}')
  from public.historico_status h join public.agendamentos a on a.id = h.agendamento_id where a.cliente_id = p_cliente
$$;

select set_config('teste.ana', pg_temp.ficha('ana@teste.local')::text, true);
select set_config('teste.bia', pg_temp.ficha('bia@teste.local')::text, true);
select set_config('teste.caio', pg_temp.ficha('caio@teste.local')::text, true);
select pg_temp.cenario(current_setting('teste.ana')::uuid, 1);
select pg_temp.cenario(current_setting('teste.bia')::uuid, 2);
select pg_temp.cenario('c1000000-0000-0000-0000-000000000001', 3);
select pg_temp.cenario(current_setting('teste.caio')::uuid, 4);

-- conta excluída pela função
select private.anonimizar_conta((select id from auth.users where email = 'ana@teste.local'));
select is(pg_temp.motivos(current_setting('teste.ana')::uuid), array['conta excluída'], 'anonimizar_conta: só o motivo fixo fica');
select is((select count(*)::int from public.historico_status h join public.agendamentos a on a.id = h.agendamento_id
  where a.cliente_id = current_setting('teste.ana')::uuid), 4, 'anonimizar_conta: as linhas do histórico continuam');

-- conta apagada no Auth (o caminho da Edge Function excluir-conta)
delete from auth.users where email = 'bia@teste.local';
select is(pg_temp.motivos(current_setting('teste.bia')::uuid), array['conta excluída'], 'deleteUser: só o motivo fixo fica');

-- ficha manual apagada a pedido
select testes.como((select id from auth.users where email = 'rachel@teste.local'), 'aal2');
select public.admin_anonimizar_ficha_manual('c1000000-0000-0000-0000-000000000001');
select testes.voltar();
select is(pg_temp.motivos('c1000000-0000-0000-0000-000000000001'), array['ficha apagada a pedido'], 'ficha manual: só o motivo fixo fica');

-- motivo digitado depois, numa reserva antiga de ficha já anonimizada, não é guardado
insert into public.agendamentos (cliente_id, servico_id, inicio, duracao_min, intervalo_min, origem, preco_centavos, prazo_cancelamento_horas)
values ('c1000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001', now() - interval '10 day', 60, 0, 'manual', 10000, 24);
select testes.como((select id from auth.users where email = 'rachel@teste.local'), 'aal2');
select public.admin_alterar_status((select id from public.agendamentos where inicio < now() - interval '9 day' and inicio > now() - interval '11 day' and cliente_id = 'c1000000-0000-0000-0000-000000000001'), 'concluido', 'Fulana 11999998888 pediu');
select testes.voltar();
select is(pg_temp.motivos('c1000000-0000-0000-0000-000000000001'), array['ficha apagada a pedido'], 'ficha anonimizada: motivo novo é ignorado');

select is(pg_temp.motivos(current_setting('teste.caio')::uuid), array['Fulana 11999998888 desmarcou'], 'outra ficha não é tocada');
update public.clientes set nome = 'Caio Novo' where id = current_setting('teste.caio')::uuid;
select is(pg_temp.motivos(current_setting('teste.caio')::uuid), array['Fulana 11999998888 desmarcou'], 'editar a ficha não apaga motivo');
select ok(not has_function_privilege('authenticated', 'private.clientes_anonimizada_limpa_historico()', 'execute'),
  'a função do gatilho não é chamável');

select * from finish();
rollback;
