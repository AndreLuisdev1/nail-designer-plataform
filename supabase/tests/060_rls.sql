begin;
select plan(194);

-- Nenhuma data é fixa: os agendamentos partem de now() e valem em qualquer dia e nos dois fusos.

-- ---------- Fixtures ----------
insert into public.categorias_servico (nome) values ('Esmaltação'), ('Sem uso');
insert into public.servicos (id, slug, nome, nome_curto, duracao_min, preco_centavos, categoria_id, ativo) values
  ('5e000000-0000-0000-0000-000000000001', 'ativo', 'Serviço ativo', 'Ativo', 60, 12000,
   (select id from public.categorias_servico where nome = 'Esmaltação'), true),
  ('5e000000-0000-0000-0000-000000000002', 'inativo-historico', 'Inativo do histórico', 'Inat hist', 60, 9000,
   (select id from public.categorias_servico where nome = 'Esmaltação'), false),
  ('5e000000-0000-0000-0000-000000000003', 'inativo-alheio', 'Inativo sem histórico', 'Inat', 60, 8000,
   (select id from public.categorias_servico where nome = 'Esmaltação'), false);
select testes.faixas(testes.proxima_data(1, 1), testes.proxima_data(1, 1), '09:00', '18:00');
insert into public.bloqueios (inicio, fim, motivo) values (now() + interval '40 days', now() + interval '41 days', 'Férias');
insert into public.clientes (id, origem, nome) values ('c1000000-0000-0000-0000-000000000001', 'manual', 'Maria Manual');

select testes.criar_usuaria('ana@teste.local', 'Ana Teste', '11987654321');
select testes.criar_usuaria('bia@teste.local', 'Bia Teste', '11987654322');
select testes.criar_usuaria('rachel@teste.local', 'Rachel Admin', '11987654329');
-- metadados hostis no cadastro: nunca dão admin
select testes.criar_usuaria('carla@teste.local', null, null, true, true,
  '{"nome":"Carla Teste","celular":"11987654323","aceite_termos":true,"admin":true,"role":"service_role"}'::jsonb);

create function pg_temp.uid(p_email text) returns uuid language sql stable as $$
  select id from auth.users where email = p_email
$$;
select testes.promover_admin(pg_temp.uid('rachel@teste.local'));

-- Ana: um agendamento num serviço hoje inativo; Bia: um no serviço ativo
insert into public.agendamentos (id, cliente_id, servico_id, inicio, duracao_min, intervalo_min, origem, preco_centavos, prazo_cancelamento_horas)
values
  ('a0000000-0000-0000-0000-000000000001', (select id from public.clientes where user_id = pg_temp.uid('ana@teste.local')),
   '5e000000-0000-0000-0000-000000000002', now() + interval '3 days', 60, 15, 'site', 9000, 48),
  ('b0000000-0000-0000-0000-000000000001', (select id from public.clientes where user_id = pg_temp.uid('bia@teste.local')),
   '5e000000-0000-0000-0000-000000000001', now() + interval '4 days', 60, 15, 'site', 12000, 48);

select set_config('teste.ana_cli', (select id::text from public.clientes where user_id = pg_temp.uid('ana@teste.local')), true);
select set_config('teste.bia_cli', (select id::text from public.clientes where user_id = pg_temp.uid('bia@teste.local')), true);

-- Roda um comando e devolve 'ok <linhas>' ou 'SQLSTATE|mensagem|detalhe'. Sempre desfaz o que o comando fez,
-- então cada caso é independente da ordem.
create function pg_temp.tentar(p_sql text) returns text language plpgsql as $$
declare
  v_linhas bigint; v_estado text; v_msg text; v_det text;
begin
  begin
    execute p_sql;
    get diagnostics v_linhas = row_count;
    raise exception using errcode = 'TT001', message = v_linhas::text;
  exception when sqlstate 'TT001' then
    return 'ok ' || sqlerrm;
  end;
exception when others then
  get stacked diagnostics v_estado = returned_sqlstate, v_msg = message_text, v_det = pg_exception_detail;
  return v_estado || '|' || v_msg || '|' || coalesce(v_det, '');
end $$;
grant execute on function pg_temp.tentar(text) to public;

-- Todo par 'schema.relação:PRIVILÉGIO' que um papel tem em public e private, lido do catálogo (tabelas, views,
-- materializadas, estrangeiras, particionadas e sequências; inclusive privilégio por coluna). Relação nova entra sozinha.
create function pg_temp.pares(p_papel text) returns setof text language sql stable as $$
  select c.relnamespace::regnamespace::text || '.' || c.relname || ':' || p
  from pg_class c
  cross join lateral unnest(case when c.relkind = 'S' then array['USAGE', 'SELECT', 'UPDATE']
                                 else array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'] end) p
  where c.relnamespace in ('public'::regnamespace, 'private'::regnamespace)
    and c.relkind in ('r', 'v', 'm', 'S', 'f', 'p')
    and case when c.relkind = 'S' then has_sequence_privilege(p_papel, c.oid, p)
             when p in ('SELECT', 'INSERT', 'UPDATE', 'REFERENCES') then has_any_column_privilege(p_papel, c.oid, p)
             else has_table_privilege(p_papel, c.oid, p) end
$$;

-- ---------- Matriz da seção 7: uma linha por célula ----------
-- esperado: 'ok N' (N linhas), 'perm' (sem privilégio: 42501) ou 'rls' (a política barra a linha nova: 42501)
create temp table casos (n int generated always as identity, papel text, rel text, op text, sql text, esperado text);
grant select on casos to public;

insert into casos (papel, rel, op, sql, esperado)
select c.papel, c.rel, c.op, c.sql,
       case c.esperado
         when 'perm' then '42501|permission denied for '
           || case when c.rel in ('meus_agendamentos', 'agenda_admin', 'resumo_clientes') then 'view ' else 'table ' end || c.rel || '|'
         when 'rls' then '42501|new row violates row-level security policy for table "' || c.rel || '"|'
         else c.esperado end
from (values
  -- configuracoes
  ('anon',   'configuracoes', 'SELECT', $q$select * from public.configuracoes$q$, 'ok 1'),
  ('anon',   'configuracoes', 'INSERT', $q$insert into public.configuracoes (id) values (true)$q$, 'perm'),
  ('anon',   'configuracoes', 'UPDATE', $q$update public.configuracoes set passo_min = 15$q$, 'perm'),
  ('anon',   'configuracoes', 'DELETE', $q$delete from public.configuracoes$q$, 'perm'),
  ('cliente','configuracoes', 'SELECT', $q$select * from public.configuracoes$q$, 'ok 1'),
  ('cliente','configuracoes', 'INSERT', $q$insert into public.configuracoes (id) values (true)$q$, 'perm'),
  ('cliente','configuracoes', 'UPDATE', $q$update public.configuracoes set passo_min = 15$q$, 'ok 0'),
  ('cliente','configuracoes', 'DELETE', $q$delete from public.configuracoes$q$, 'perm'),
  ('admin',  'configuracoes', 'SELECT', $q$select * from public.configuracoes$q$, 'ok 1'),
  ('admin',  'configuracoes', 'INSERT', $q$insert into public.configuracoes (id) values (true)$q$, 'perm'),
  ('admin',  'configuracoes', 'UPDATE', $q$update public.configuracoes set passo_min = 15$q$, 'ok 1'),
  ('admin',  'configuracoes', 'UPDATE id', $q$update public.configuracoes set id = true$q$, 'perm'),
  ('admin',  'configuracoes', 'UPDATE atualizado_em', $q$update public.configuracoes set atualizado_em = now()$q$, 'perm'),
  ('admin',  'configuracoes', 'DELETE', $q$delete from public.configuracoes$q$, 'perm'),
  -- categorias_servico
  ('anon',   'categorias_servico', 'SELECT', $q$select * from public.categorias_servico$q$, 'ok 2'),
  ('anon',   'categorias_servico', 'INSERT', $q$insert into public.categorias_servico (nome) values ('Nova categoria')$q$, 'perm'),
  ('anon',   'categorias_servico', 'UPDATE', $q$update public.categorias_servico set ordem = 1$q$, 'perm'),
  ('anon',   'categorias_servico', 'DELETE', $q$delete from public.categorias_servico where nome = 'Sem uso'$q$, 'perm'),
  ('cliente','categorias_servico', 'SELECT', $q$select * from public.categorias_servico$q$, 'ok 2'),
  ('cliente','categorias_servico', 'INSERT', $q$insert into public.categorias_servico (nome) values ('Nova categoria')$q$, 'rls'),
  ('cliente','categorias_servico', 'UPDATE', $q$update public.categorias_servico set ordem = 1$q$, 'ok 0'),
  ('cliente','categorias_servico', 'DELETE', $q$delete from public.categorias_servico where nome = 'Sem uso'$q$, 'ok 0'),
  ('admin',  'categorias_servico', 'SELECT', $q$select * from public.categorias_servico$q$, 'ok 2'),
  ('admin',  'categorias_servico', 'INSERT', $q$insert into public.categorias_servico (nome) values ('Nova categoria')$q$, 'ok 1'),
  ('admin',  'categorias_servico', 'UPDATE', $q$update public.categorias_servico set ordem = 1$q$, 'ok 2'),
  ('admin',  'categorias_servico', 'DELETE', $q$delete from public.categorias_servico where nome = 'Sem uso'$q$, 'ok 1'),
  -- servicos
  ('anon',   'servicos', 'SELECT', $q$select * from public.servicos$q$, 'ok 1'),
  ('anon',   'servicos', 'INSERT', $q$insert into public.servicos (slug, nome, nome_curto, duracao_min, preco_centavos, categoria_id)
                                   values ('novo', 'Serviço novo', 'Novo', 30, 5000, (select min(id) from public.categorias_servico))$q$, 'perm'),
  ('anon',   'servicos', 'UPDATE', $q$update public.servicos set ordem = 1$q$, 'perm'),
  ('anon',   'servicos', 'DELETE', $q$delete from public.servicos where slug = 'inativo-alheio'$q$, 'perm'),
  ('cliente','servicos', 'SELECT', $q$select * from public.servicos$q$, 'ok 2'),
  ('cliente','servicos', 'INSERT', $q$insert into public.servicos (slug, nome, nome_curto, duracao_min, preco_centavos, categoria_id)
                                   values ('novo', 'Serviço novo', 'Novo', 30, 5000, (select min(id) from public.categorias_servico))$q$, 'rls'),
  ('cliente','servicos', 'UPDATE', $q$update public.servicos set ordem = 1$q$, 'ok 0'),
  ('cliente','servicos', 'DELETE', $q$delete from public.servicos where slug = 'inativo-alheio'$q$, 'ok 0'),
  ('admin',  'servicos', 'SELECT', $q$select * from public.servicos$q$, 'ok 3'),
  ('admin',  'servicos', 'INSERT', $q$insert into public.servicos (slug, nome, nome_curto, duracao_min, preco_centavos, categoria_id)
                                   values ('novo', 'Serviço novo', 'Novo', 30, 5000, (select min(id) from public.categorias_servico))$q$, 'ok 1'),
  ('admin',  'servicos', 'UPDATE', $q$update public.servicos set ordem = 1$q$, 'ok 3'),
  ('admin',  'servicos', 'DELETE', $q$delete from public.servicos where slug = 'inativo-alheio'$q$, 'ok 1'),
  -- faixas_atendimento
  ('anon',   'faixas_atendimento', 'SELECT', $q$select * from public.faixas_atendimento$q$, 'ok 1'),
  ('anon',   'faixas_atendimento', 'INSERT', $q$insert into public.faixas_atendimento (data, hora_inicio, hora_fim) values (testes.proxima_data(2, 1), '09:00', '18:00')$q$, 'perm'),
  ('anon',   'faixas_atendimento', 'UPDATE', $q$update public.faixas_atendimento set hora_fim = '17:00'$q$, 'perm'),
  ('anon',   'faixas_atendimento', 'DELETE', $q$delete from public.faixas_atendimento$q$, 'perm'),
  ('cliente','faixas_atendimento', 'SELECT', $q$select * from public.faixas_atendimento$q$, 'ok 1'),
  ('cliente','faixas_atendimento', 'INSERT', $q$insert into public.faixas_atendimento (data, hora_inicio, hora_fim) values (testes.proxima_data(2, 1), '09:00', '18:00')$q$, 'rls'),
  ('cliente','faixas_atendimento', 'UPDATE', $q$update public.faixas_atendimento set hora_fim = '17:00'$q$, 'ok 0'),
  ('cliente','faixas_atendimento', 'DELETE', $q$delete from public.faixas_atendimento$q$, 'ok 0'),
  ('admin',  'faixas_atendimento', 'SELECT', $q$select * from public.faixas_atendimento$q$, 'ok 1'),
  ('admin',  'faixas_atendimento', 'INSERT', $q$insert into public.faixas_atendimento (data, hora_inicio, hora_fim) values (testes.proxima_data(2, 1), '09:00', '18:00')$q$, 'ok 1'),
  ('admin',  'faixas_atendimento', 'INSERT hoje', $q$insert into public.faixas_atendimento (data, hora_inicio, hora_fim) values (private.hoje(), '09:00', '18:00')$q$, 'ok 1'),
  ('admin',  'faixas_atendimento', 'INSERT ontem', $q$insert into public.faixas_atendimento (data, hora_inicio, hora_fim) values (private.hoje() - 1, '09:00', '18:00')$q$, 'rls'),
  ('admin',  'faixas_atendimento', 'UPDATE', $q$update public.faixas_atendimento set hora_fim = '17:00'$q$, 'ok 1'),
  ('admin',  'faixas_atendimento', 'DELETE', $q$delete from public.faixas_atendimento$q$, 'ok 1'),
  -- bloqueios
  ('anon',   'bloqueios', 'SELECT', $q$select * from public.bloqueios$q$, 'perm'),
  ('anon',   'bloqueios', 'INSERT', $q$insert into public.bloqueios (inicio, fim) values (now() + interval '50 days', now() + interval '51 days')$q$, 'perm'),
  ('anon',   'bloqueios', 'UPDATE', $q$update public.bloqueios set motivo = 'Outro'$q$, 'perm'),
  ('anon',   'bloqueios', 'DELETE', $q$delete from public.bloqueios$q$, 'perm'),
  ('cliente','bloqueios', 'SELECT', $q$select * from public.bloqueios$q$, 'ok 0'),
  ('cliente','bloqueios', 'INSERT', $q$insert into public.bloqueios (inicio, fim) values (now() + interval '50 days', now() + interval '51 days')$q$, 'rls'),
  ('cliente','bloqueios', 'UPDATE', $q$update public.bloqueios set motivo = 'Outro'$q$, 'ok 0'),
  ('cliente','bloqueios', 'DELETE', $q$delete from public.bloqueios$q$, 'ok 0'),
  ('admin',  'bloqueios', 'SELECT', $q$select * from public.bloqueios$q$, 'ok 1'),
  ('admin',  'bloqueios', 'INSERT', $q$insert into public.bloqueios (inicio, fim) values (now() + interval '50 days', now() + interval '51 days')$q$, 'ok 1'),
  ('admin',  'bloqueios', 'UPDATE', $q$update public.bloqueios set motivo = 'Outro'$q$, 'ok 1'),
  ('admin',  'bloqueios', 'DELETE', $q$delete from public.bloqueios$q$, 'ok 1'),
  -- clientes
  ('anon',   'clientes', 'SELECT', $q$select * from public.clientes$q$, 'perm'),
  ('anon',   'clientes', 'INSERT', $q$insert into public.clientes (origem, nome) values ('manual', 'Nova Manual')$q$, 'perm'),
  ('anon',   'clientes', 'UPDATE', $q$update public.clientes set nome = 'Trocado'$q$, 'perm'),
  ('anon',   'clientes', 'DELETE', $q$delete from public.clientes$q$, 'perm'),
  ('cliente','clientes', 'SELECT', $q$select * from public.clientes$q$, 'ok 1'),
  ('cliente','clientes', 'INSERT', $q$insert into public.clientes (origem, nome) values ('manual', 'Nova Manual')$q$, 'perm'),
  ('cliente','clientes', 'UPDATE', $q$update public.clientes set nome = 'Trocado'$q$, 'perm'),
  ('cliente','clientes', 'DELETE', $q$delete from public.clientes$q$, 'perm'),
  ('admin',  'clientes', 'SELECT', $q$select * from public.clientes$q$, 'ok 5'),
  ('admin',  'clientes', 'INSERT', $q$insert into public.clientes (origem, nome) values ('manual', 'Nova Manual')$q$, 'perm'),
  ('admin',  'clientes', 'UPDATE', $q$update public.clientes set nome = 'Trocado'$q$, 'perm'),
  ('admin',  'clientes', 'DELETE', $q$delete from public.clientes$q$, 'perm'),
  -- consentimentos
  ('anon',   'consentimentos', 'SELECT', $q$select * from public.consentimentos$q$, 'perm'),
  ('anon',   'consentimentos', 'INSERT', $q$insert into public.consentimentos (cliente_id, tipo, concedido)
                                         values ('c1000000-0000-0000-0000-000000000001', 'promocoes_email', true)$q$, 'perm'),
  ('anon',   'consentimentos', 'UPDATE', $q$update public.consentimentos set concedido = false$q$, 'perm'),
  ('anon',   'consentimentos', 'DELETE', $q$delete from public.consentimentos$q$, 'perm'),
  ('cliente','consentimentos', 'SELECT', $q$select * from public.consentimentos$q$, 'ok 2'),
  ('cliente','consentimentos', 'INSERT', $q$insert into public.consentimentos (cliente_id, tipo, concedido)
                                         values ('c1000000-0000-0000-0000-000000000001', 'promocoes_email', true)$q$, 'perm'),
  ('cliente','consentimentos', 'UPDATE', $q$update public.consentimentos set concedido = false$q$, 'perm'),
  ('cliente','consentimentos', 'DELETE', $q$delete from public.consentimentos$q$, 'perm'),
  ('admin',  'consentimentos', 'SELECT', $q$select * from public.consentimentos$q$, 'ok 8'),
  ('admin',  'consentimentos', 'INSERT', $q$insert into public.consentimentos (cliente_id, tipo, concedido)
                                         values ('c1000000-0000-0000-0000-000000000001', 'promocoes_email', true)$q$, 'perm'),
  ('admin',  'consentimentos', 'UPDATE', $q$update public.consentimentos set concedido = false$q$, 'perm'),
  ('admin',  'consentimentos', 'DELETE', $q$delete from public.consentimentos$q$, 'perm'),
  -- agendamentos
  ('anon',   'agendamentos', 'SELECT', $q$select * from public.agendamentos$q$, 'perm'),
  ('anon',   'agendamentos', 'INSERT', $q$insert into public.agendamentos (cliente_id, servico_id, inicio, duracao_min, intervalo_min, origem,
                                         preco_centavos, prazo_cancelamento_horas) values ('c1000000-0000-0000-0000-000000000001',
                                         '5e000000-0000-0000-0000-000000000001', now() + interval '10 days', 60, 15, 'manual', 12000, 48)$q$, 'perm'),
  ('anon',   'agendamentos', 'UPDATE', $q$update public.agendamentos set status = 'cancelado'$q$, 'perm'),
  ('anon',   'agendamentos', 'DELETE', $q$delete from public.agendamentos$q$, 'perm'),
  ('cliente','agendamentos', 'SELECT', $q$select * from public.agendamentos$q$, 'ok 1'),
  ('cliente','agendamentos', 'INSERT', $q$insert into public.agendamentos (cliente_id, servico_id, inicio, duracao_min, intervalo_min, origem,
                                         preco_centavos, prazo_cancelamento_horas) values ('c1000000-0000-0000-0000-000000000001',
                                         '5e000000-0000-0000-0000-000000000001', now() + interval '10 days', 60, 15, 'manual', 12000, 48)$q$, 'perm'),
  ('cliente','agendamentos', 'UPDATE', $q$update public.agendamentos set status = 'cancelado'$q$, 'perm'),
  ('cliente','agendamentos', 'DELETE', $q$delete from public.agendamentos$q$, 'perm'),
  ('admin',  'agendamentos', 'SELECT', $q$select * from public.agendamentos$q$, 'ok 2'),
  ('admin',  'agendamentos', 'INSERT', $q$insert into public.agendamentos (cliente_id, servico_id, inicio, duracao_min, intervalo_min, origem,
                                         preco_centavos, prazo_cancelamento_horas) values ('c1000000-0000-0000-0000-000000000001',
                                         '5e000000-0000-0000-0000-000000000001', now() + interval '10 days', 60, 15, 'manual', 12000, 48)$q$, 'perm'),
  ('admin',  'agendamentos', 'UPDATE', $q$update public.agendamentos set status = 'cancelado'$q$, 'perm'),
  ('admin',  'agendamentos', 'DELETE', $q$delete from public.agendamentos$q$, 'perm'),
  -- historico_status
  ('anon',   'historico_status', 'SELECT', $q$select * from public.historico_status$q$, 'perm'),
  ('anon',   'historico_status', 'INSERT', $q$insert into public.historico_status (agendamento_id, status_novo)
                                           values ('a0000000-0000-0000-0000-000000000001', 'cancelado')$q$, 'perm'),
  ('anon',   'historico_status', 'UPDATE', $q$update public.historico_status set motivo = 'x'$q$, 'perm'),
  ('anon',   'historico_status', 'DELETE', $q$delete from public.historico_status$q$, 'perm'),
  ('cliente','historico_status', 'SELECT', $q$select * from public.historico_status$q$, 'ok 0'),
  ('cliente','historico_status', 'INSERT', $q$insert into public.historico_status (agendamento_id, status_novo)
                                           values ('a0000000-0000-0000-0000-000000000001', 'cancelado')$q$, 'perm'),
  ('cliente','historico_status', 'UPDATE', $q$update public.historico_status set motivo = 'x'$q$, 'perm'),
  ('cliente','historico_status', 'DELETE', $q$delete from public.historico_status$q$, 'perm'),
  ('admin',  'historico_status', 'SELECT', $q$select * from public.historico_status$q$, 'ok 2'),
  ('admin',  'historico_status', 'INSERT', $q$insert into public.historico_status (agendamento_id, status_novo)
                                           values ('a0000000-0000-0000-0000-000000000001', 'cancelado')$q$, 'perm'),
  ('admin',  'historico_status', 'UPDATE', $q$update public.historico_status set motivo = 'x'$q$, 'perm'),
  ('admin',  'historico_status', 'DELETE', $q$delete from public.historico_status$q$, 'perm'),
  -- views (só leitura, só authenticated)
  ('anon',   'meus_agendamentos', 'SELECT', $q$select * from public.meus_agendamentos$q$, 'perm'),
  ('anon',   'agenda_admin', 'SELECT', $q$select * from public.agenda_admin$q$, 'perm'),
  ('anon',   'resumo_clientes', 'SELECT', $q$select * from public.resumo_clientes$q$, 'perm'),
  ('cliente','meus_agendamentos', 'SELECT', $q$select * from public.meus_agendamentos$q$, 'ok 1'),
  ('cliente','agenda_admin', 'SELECT', $q$select * from public.agenda_admin$q$, 'ok 1'),
  ('cliente','resumo_clientes', 'SELECT', $q$select * from public.resumo_clientes$q$, 'ok 1'),
  ('admin',  'meus_agendamentos', 'SELECT', $q$select * from public.meus_agendamentos$q$, 'ok 0'),
  ('admin',  'agenda_admin', 'SELECT', $q$select * from public.agenda_admin$q$, 'ok 2'),
  ('admin',  'resumo_clientes', 'SELECT', $q$select * from public.resumo_clientes$q$, 'ok 5')
) c(papel, rel, op, sql, esperado);

-- Quem não é admin (com ficha, 2 consentimentos e nenhum agendamento) vê o mesmo que uma cliente.
-- Vale para a admin com aal1, para a admin removida com JWT aal2 ainda válido e para claims hostis.
insert into casos (papel, rel, op, sql, esperado)
select p.papel, c.rel, c.op, c.sql,
       case c.esperado when 'rls' then '42501|new row violates row-level security policy for table "' || c.rel || '"|' else c.esperado end
from (values ('admin_aal1'), ('admin_removida'), ('claims_hostis')) p(papel)
cross join (values
  ('clientes', 'SELECT', $q$select * from public.clientes$q$, 'ok 1'),
  ('consentimentos', 'SELECT', $q$select * from public.consentimentos$q$, 'ok 2'),
  ('agendamentos', 'SELECT', $q$select * from public.agendamentos$q$, 'ok 0'),
  ('historico_status', 'SELECT', $q$select * from public.historico_status$q$, 'ok 0'),
  ('bloqueios', 'SELECT', $q$select * from public.bloqueios$q$, 'ok 0'),
  ('bloqueios', 'INSERT', $q$insert into public.bloqueios (inicio, fim) values (now() + interval '50 days', now() + interval '51 days')$q$, 'rls'),
  ('servicos', 'SELECT', $q$select * from public.servicos$q$, 'ok 1'),
  ('configuracoes', 'UPDATE', $q$update public.configuracoes set passo_min = 15$q$, 'ok 0'),
  ('agenda_admin', 'SELECT', $q$select * from public.agenda_admin$q$, 'ok 0'),
  ('resumo_clientes', 'SELECT', $q$select * from public.resumo_clientes$q$, 'ok 1')
) c(rel, op, sql, esperado);

select testes.como_anon();
select is(pg_temp.tentar(sql), esperado, format('anon: %s em %s', op, rel)) from casos where papel = 'anon' order by n;
select testes.voltar();

select testes.como(pg_temp.uid('ana@teste.local'));
select is(pg_temp.tentar(sql), esperado, format('cliente: %s em %s', op, rel)) from casos where papel = 'cliente' order by n;
select testes.voltar();

select testes.como(pg_temp.uid('rachel@teste.local'), 'aal2');
select is(pg_temp.tentar(sql), esperado, format('admin aal2: %s em %s', op, rel)) from casos where papel = 'admin' order by n;
select testes.voltar();

select testes.como(pg_temp.uid('rachel@teste.local'), 'aal1');
select is(pg_temp.tentar(sql), esperado, format('admin com aal1 = cliente: %s em %s', op, rel)) from casos where papel = 'admin_aal1' order by n;
select testes.voltar();

-- ---------- Isolamento entre clientes (Review Focus 1) ----------
select testes.como(pg_temp.uid('ana@teste.local'));
select is(
  array[(select string_agg(id::text, ',') from public.agendamentos),
        (select string_agg(id::text, ',') from public.meus_agendamentos),
        (select string_agg(id::text, ',') from public.agenda_admin),
        (select string_agg(id::text, ',') from public.clientes),
        (select string_agg(distinct cliente_id::text, ',') from public.consentimentos),
        (select string_agg(cliente_id::text, ',') from public.resumo_clientes)],
  array['a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001',
        current_setting('teste.ana_cli'), current_setting('teste.ana_cli'), current_setting('teste.ana_cli')],
  'Ana vê só o agendamento, a ficha e os consentimentos dela, nas tabelas e nas views');
select is((select array_agg(slug order by slug) from public.servicos), array['ativo', 'inativo-historico'],
  'Ana vê o serviço ativo e o inativo do histórico dela, não o inativo que nunca usou');
select is(
  (select concat_ws('|', servico_nome, status, preco_centavos, desconto_centavos, valor_final_centavos,
                    (prazo_limite = inicio - interval '48 hours')::text, (fim = inicio + interval '60 minutes')::text)
   from public.meus_agendamentos),
  'Inativo do histórico|confirmado|9000|0|9000|true|true',
  'meus_agendamentos traz o nome do serviço (mesmo inativo), os valores e prazo_limite = início - prazo de cancelamento');
select testes.voltar();

select testes.como(pg_temp.uid('bia@teste.local'));
select is(
  array[(select string_agg(id::text, ',') from public.agendamentos),
        (select string_agg(id::text, ',') from public.meus_agendamentos),
        (select string_agg(id::text, ',') from public.agenda_admin),
        (select string_agg(id::text, ',') from public.clientes),
        (select string_agg(distinct cliente_id::text, ',') from public.consentimentos),
        (select string_agg(cliente_id::text, ',') from public.resumo_clientes)],
  array['b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001',
        current_setting('teste.bia_cli'), current_setting('teste.bia_cli'), current_setting('teste.bia_cli')],
  'Bia vê só o que é dela, nunca o da Ana');
select is((select array_agg(slug order by slug) from public.servicos), array['ativo'],
  'Bia não vê o inativo do histórico da Ana');
select testes.voltar();

select testes.como_anon();
select is((select array_agg(slug order by slug) from public.servicos), array['ativo'], 'anon só vê serviços ativos');
select testes.voltar();

-- ---------- Admin (Review Focus 5) ----------
select testes.como(pg_temp.uid('rachel@teste.local'), 'aal2');
select is(private.eh_admin(), true, 'linha em private.admins + aal2 = admin');
select is(public.sou_admin(), true, 'sou_admin: admin com aal2');
select is(
  (select concat_ws('|', cliente_nome, cliente_celular, cliente_email, servico_nome, valor_final_centavos)
   from public.agenda_admin where id = 'b0000000-0000-0000-0000-000000000001'),
  'Bia Teste|11987654322|bia@teste.local|Serviço ativo|12000', 'agenda_admin entrega à admin nome, celular e e-mail da cliente');
select is(
  (select concat_ws('|', nome, total_agendamentos, origem) from public.resumo_clientes where cliente_id = 'c1000000-0000-0000-0000-000000000001'),
  'Maria Manual|0|manual', 'resumo_clientes mostra à admin também a ficha manual sem agendamentos');
update public.configuracoes set passo_min = 15;
select testes.voltar();
select is((select passo_min from public.configuracoes), 15::smallint, 'admin aal2 altera passo_min de verdade');

select testes.como(pg_temp.uid('ana@teste.local'));
update public.configuracoes set passo_min = 5;
select is(public.sou_admin(), false, 'sou_admin: cliente');
select is(public.e_admin_cadastrada(), false, 'e_admin_cadastrada: cliente');
select testes.voltar();
select testes.como_anon();
select throws_ok($q$select public.sou_admin()$q$, '42501', null, 'sou_admin: anon não executa');
select throws_ok($q$select public.e_admin_cadastrada()$q$, '42501', null, 'e_admin_cadastrada: anon não executa');
select testes.voltar();
select is((select passo_min from public.configuracoes), 15::smallint, 'o update da cliente em configuracoes não muda nada (a RLS filtra)');

select testes.como(pg_temp.uid('rachel@teste.local'), 'aal1');
select is(private.eh_admin(), false, 'admin sem aal2 não é admin');
select is(public.sou_admin(), false, 'sou_admin: admin com aal1');
select is(public.e_admin_cadastrada(), true, 'e_admin_cadastrada: admin já com aal1');
select testes.voltar();

-- o TOTP concluído há mais de 7 dias não vale mais (o JWT tem aal2, mas o amr está velho)
select testes.como(pg_temp.uid('rachel@teste.local'), 'aal2', interval '8 days');
select is(public.sou_admin(), false, 'sou_admin: aal2 com TOTP de 8 dias atrás');
select is((select count(*) from public.agenda_admin), 0::bigint, 'agenda_admin vazia para o aal2 com TOTP de 8 dias');
select testes.voltar();
select testes.como(pg_temp.uid('rachel@teste.local'), 'aal2', interval '1 day');
select is(public.sou_admin(), true, 'sou_admin: aal2 com TOTP de 1 dia atrás');
select testes.voltar();

-- remover a linha corta o acesso na hora, com o mesmo JWT aal2
delete from private.admins where user_id = pg_temp.uid('rachel@teste.local');
select testes.como(pg_temp.uid('rachel@teste.local'), 'aal2');
select is(private.eh_admin(), false, 'sem a linha em private.admins o mesmo JWT aal2 deixa de ser admin');
select is(pg_temp.tentar(sql), esperado, format('admin removida: %s em %s', op, rel)) from casos where papel = 'admin_removida' order by n;
select testes.voltar();

-- claims que a usuária controla (user_metadata) ou o Auth emite (app_metadata) nunca dão admin
select set_config('request.jwt.claims', json_build_object(
  'sub', pg_temp.uid('carla@teste.local'), 'role', 'authenticated', 'aal', 'aal2', 'admin', true,
  'user_metadata', json_build_object('admin', true, 'role', 'service_role'),
  'app_metadata', json_build_object('admin', true, 'role', 'service_role', 'provider', 'email'))::text, true);
set local role authenticated;
select is(private.eh_admin(), false, 'admin: true e role service_role em user_metadata/app_metadata não dão admin');
select is(pg_temp.tentar(sql), esperado, format('claims hostis: %s em %s', op, rel)) from casos where papel = 'claims_hostis' order by n;
select testes.voltar();
select is((select count(*) from private.admins), 0::bigint, 'nenhuma linha em private.admins veio de metadados ou claims');

-- ---------- Grants ----------
select is(has_table_privilege('anon', 'public.agendamentos', 'select'), false, 'anon não tem SELECT em agendamentos');
-- conjunto exato: relação nova, privilégio novo ou sequência aberta aparece como "Extra records" na falha
select set_eq($q$select * from pg_temp.pares('anon')$q$,
  array['public.configuracoes:SELECT', 'public.categorias_servico:SELECT', 'public.servicos:SELECT', 'public.faixas_atendimento:SELECT',
        'public.contato:SELECT', 'public.portfolio_itens:SELECT'],
  'anon: em todo public e private (tabelas, views, sequências), só SELECT nas 6 tabelas públicas');
select set_eq($q$select * from pg_temp.pares('authenticated')$q$,
  array['public.configuracoes:SELECT', 'public.configuracoes:UPDATE',
        'public.categorias_servico:SELECT', 'public.categorias_servico:INSERT', 'public.categorias_servico:UPDATE', 'public.categorias_servico:DELETE',
        'public.servicos:SELECT', 'public.servicos:INSERT', 'public.servicos:UPDATE', 'public.servicos:DELETE',
        'public.faixas_atendimento:SELECT', 'public.faixas_atendimento:INSERT', 'public.faixas_atendimento:UPDATE', 'public.faixas_atendimento:DELETE',
        'public.bloqueios:SELECT', 'public.bloqueios:INSERT', 'public.bloqueios:UPDATE', 'public.bloqueios:DELETE',
        'public.clientes:SELECT', 'public.consentimentos:SELECT', 'public.agendamentos:SELECT', 'public.historico_status:SELECT',
        'public.meus_agendamentos:SELECT', 'public.agenda_admin:SELECT', 'public.resumo_clientes:SELECT',
        'public.feedbacks:SELECT', 'public.feedbacks_admin:SELECT',
        'public.contato:SELECT', 'public.contato:UPDATE', 'public.portfolio_itens:SELECT', 'public.portfolio_itens:INSERT', 'public.portfolio_itens:UPDATE',
        'public.portfolio_itens:DELETE'],
  'authenticated: em todo public e private, só a matriz (escrita de cadastro, que a política restringe à admin; leitura que a política filtra; nenhuma sequência)');
select is(
  (select array_agg(attname::text order by attnum) from pg_attribute
   where attrelid = 'public.configuracoes'::regclass and attnum > 0 and not attisdropped
     and has_column_privilege('authenticated', 'public.configuracoes', attname, 'UPDATE')),
  array['intervalo_min', 'passo_min', 'antecedencia_min', 'dias_abertos', 'prazo_cancelamento_horas', 'max_agendamentos_futuros',
        'max_tentativas_cupom_hora', 'moderacao_previa_feedback', 'versao_termos', 'versao_privacidade'],
  'UPDATE em configuracoes só nas colunas listadas (nem id nem atualizado_em)');

-- schema private: o que anon e authenticated alcançam
select is(
  (select array_agg(proname::text order by proname) from pg_proc
   where pronamespace = 'private'::regnamespace and has_function_privilege('anon', oid, 'EXECUTE')),
  array['feedbacks_publicados_impl', 'horarios_disponiveis_impl'], 'anon executa só as duas funções de leitura pública de private');
select is(
  (select array_agg(proname::text order by proname) from pg_proc
   where pronamespace = 'private'::regnamespace and has_function_privilege('authenticated', oid, 'EXECUTE')),
  array['aceitar_termos_vigentes', 'admin_alterar_status', 'admin_anonimizar_ficha_manual', 'admin_atualizar_cliente_manual', 'admin_criar_agendamento',
        'admin_moderar_feedback', 'admin_substituir_faixas', 'admin_vincular_cliente', 'atualizar_meus_dados', 'criar_agendamento',
        'definir_consentimento_promocoes', 'eh_admin', 'enviar_feedback', 'exportar_meus_dados', 'feedbacks_publicados_impl', 'hoje',
        'horarios_disponiveis_impl', 'meu_cliente_id'],
  'authenticated executa só as funções de private que o site, a admin e as políticas usam');
-- schema public: faixa_horario e faixa_horario_multirange (construtores do tipo de faixa, dono supabase_admin) saem
-- executáveis por PUBLIC e o postgres não consegue revogá-los (o revoke é silencioso e não faz nada); por isso entram nos conjuntos
select set_eq(
  $q$select proname::text from pg_proc p where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'EXECUTE')
     and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')$q$,
  array['horarios_disponiveis', 'feedbacks_publicados', 'faixa_horario', 'faixa_horario_multirange'],
  'anon executa em public só horarios_disponiveis, feedbacks_publicados e os construtores do tipo de faixa');
select set_eq(
  $q$select proname::text from pg_proc p where pronamespace = 'public'::regnamespace and has_function_privilege('authenticated', oid, 'EXECUTE')
     and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')$q$,
  array['horarios_disponiveis', 'faixa_horario', 'faixa_horario_multirange',
        'aceitar_termos_vigentes', 'atualizar_meus_dados', 'definir_consentimento_promocoes', 'exportar_meus_dados', 'criar_agendamento',
        'admin_alterar_status', 'admin_anonimizar_ficha_manual', 'admin_atualizar_cliente_manual', 'admin_criar_agendamento', 'admin_substituir_faixas', 'admin_vincular_cliente', 'sou_admin', 'e_admin_cadastrada',
        'enviar_feedback', 'admin_moderar_feedback', 'feedbacks_publicados'],
  'authenticated executa em public só os envelopes do site e da admin, horarios_disponiveis e os construtores do tipo de faixa (anonimizar_conta fica de fora)');
select is(
  (select array_agg(fn || '=' || has_function_privilege('anon', fn, 'EXECUTE')::int || has_function_privilege('authenticated', fn, 'EXECUTE')::int
                    || has_function_privilege('service_role', fn, 'EXECUTE')::int order by n)
   from unnest(array['public.criar_agendamento(uuid,date,time)', 'private.criar_agendamento(uuid,date,time)', 'private.meu_cliente_id()',
                     'private.eh_admin()']) with ordinality t(fn, n)),
  array['public.criar_agendamento(uuid,date,time)=010', 'private.criar_agendamento(uuid,date,time)=010', 'private.meu_cliente_id()=010',
        'private.eh_admin()=010'],
  'agendar, meu_cliente_id e eh_admin: só authenticated (service_role perdeu o envelope de criar_agendamento)');

-- ---------- Estrutura ----------
select is(
  (select concat_ws('|', prosecdef::text, proconfig::text, provolatile) from pg_proc where oid = 'private.eh_admin()'::regprocedure),
  'true|{"search_path=\"\""}|s', 'eh_admin é SECURITY DEFINER, STABLE e com search_path vazio');
select is(
  (select relrowsecurity::text || '|' || (select count(*) from pg_policies where schemaname = 'private' and tablename = 'admins')
   from pg_class where oid = 'private.admins'::regclass),
  'true|0', 'private.admins tem RLS ligada e nenhuma política');
select is(
  (select array_agg(tablename || ':' || policyname || ':' || cmd || ':' || roles::text order by tablename, policyname)
   from pg_policies where schemaname = 'public'),
  array['agendamentos:agendamentos_admin:SELECT:{authenticated}', 'agendamentos:agendamentos_proprios:SELECT:{authenticated}',
        'bloqueios:bloqueios_admin:ALL:{authenticated}',
        'categorias_servico:categorias_admin:ALL:{authenticated}', 'categorias_servico:categorias_leitura:SELECT:{anon,authenticated}',
        'clientes:clientes_admin:SELECT:{authenticated}', 'clientes:clientes_propria:SELECT:{authenticated}',
        'configuracoes:configuracoes_admin_altera:UPDATE:{authenticated}', 'configuracoes:configuracoes_leitura:SELECT:{anon,authenticated}',
        'consentimentos:consentimentos_admin:SELECT:{authenticated}', 'consentimentos:consentimentos_proprios:SELECT:{authenticated}',
        'contato:contato_admin_altera:UPDATE:{authenticated}', 'contato:contato_leitura:SELECT:{anon,authenticated}',
        'faixas_atendimento:faixas_admin:ALL:{authenticated}', 'faixas_atendimento:faixas_leitura:SELECT:{anon,authenticated}',
        'feedbacks:feedbacks_admin:SELECT:{authenticated}', 'feedbacks:feedbacks_proprios:SELECT:{authenticated}',
        'historico_status:historico_admin:SELECT:{authenticated}',
        'portfolio_itens:portfolio_admin:ALL:{authenticated}', 'portfolio_itens:portfolio_publico:SELECT:{anon,authenticated}',
        'servicos:servicos_admin:ALL:{authenticated}', 'servicos:servicos_ativos_publico:SELECT:{anon}',
        'servicos:servicos_cliente:SELECT:{authenticated}'],
  'as políticas são exatamente as da seção 7, cada uma com o papel explícito');
select is(
  (select count(*) from pg_policies where schemaname = 'public'
     and concat_ws(' ', qual, with_check) ~ '(?<!SELECT )(private|auth)\.[a-z_]+\('),
  0::bigint, 'toda função usada nas políticas vem embrulhada em (select ...)');
select is(
  (select array_agg(relname::text || '=' || array_to_string(reloptions, ',') order by relname) from pg_class
   where oid in ('public.meus_agendamentos'::regclass, 'public.agenda_admin'::regclass, 'public.resumo_clientes'::regclass)),
  array['agenda_admin=security_invoker=true', 'meus_agendamentos=security_invoker=true', 'resumo_clientes=security_invoker=true'],
  'as 3 views são security_invoker');
select is(
  (select array_agg(attname::text order by attnum) from pg_attribute where attrelid = 'public.meus_agendamentos'::regclass and attnum > 0),
  array['id', 'servico_nome', 'inicio', 'fim', 'status', 'preco_centavos', 'desconto_centavos', 'valor_final_centavos', 'prazo_limite', 'avaliado'],
  'colunas de meus_agendamentos');
select is(
  (select array_agg(attname::text order by attnum) from pg_attribute where attrelid = 'public.agenda_admin'::regclass and attnum > 0),
  array['id', 'inicio', 'fim', 'status', 'origem', 'servico_id', 'servico_nome', 'cliente_id', 'cliente_nome', 'cliente_celular',
        'cliente_email', 'preco_centavos', 'valor_final_centavos'],
  'colunas de agenda_admin');
select is(
  (select array_agg(attname::text order by attnum) from pg_attribute where attrelid = 'public.resumo_clientes'::regclass and attnum > 0),
  array['cliente_id', 'nome', 'email', 'celular', 'origem', 'total_agendamentos', 'ultimo_agendamento'],
  'colunas de resumo_clientes');

-- ---------- Ordem dos aceites (item carregado da tarefa 5) ----------
-- Dani aceitou a versão vigente no cadastro; uma linha MAIS NOVA de termos com versão antiga passa a valer
select testes.criar_usuaria('dani@teste.local', 'Dani Teste', '11987654328');
insert into public.consentimentos (cliente_id, tipo, concedido, versao_documento, registrado_em)
values ((select id from public.clientes where user_id = pg_temp.uid('dani@teste.local')), 'termos_uso', true, 'v0-antiga',
        now() + interval '1 minute');
select testes.como(pg_temp.uid('dani@teste.local'));
select is(pg_temp.tentar($q$select public.criar_agendamento('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:00')$q$),
  'P0001|ACEITE_PENDENTE|Aceite os termos de uso e a política de privacidade para continuar.',
  'ACEITE_PENDENTE: o aceite mais recente (versão antiga) vale, não o anterior da versão vigente');
select testes.voltar();

select * from finish();
rollback;
