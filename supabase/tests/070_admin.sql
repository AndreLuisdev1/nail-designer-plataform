begin;
select plan(192);

-- Nenhuma data é fixa: futuras saem de testes.proxima_data, passadas de pg_temp.passado (hoje em São Paulo menos N dias),
-- então tudo vale em qualquer dia e nos dois fusos do banco.

-- ---------- Fixtures ----------
insert into public.categorias_servico (nome) values ('Esmaltação');
insert into public.servicos (id, slug, nome, nome_curto, duracao_min, preco_centavos, categoria_id, ativo) values
  ('5e000000-0000-0000-0000-000000000001', 'gel', 'Gel na unha', 'Gel', 60, 12000, (select id from public.categorias_servico limit 1), true),
  ('5e000000-0000-0000-0000-000000000002', 'inativo', 'Serviço inativo', 'Inativo', 30, 5000, (select id from public.categorias_servico limit 1), false);
-- sem faixa nenhuma de propósito: a admin passa por cima dele

select testes.criar_usuaria('rachel@teste.local', 'Rachel Admin', '11987654329');
select testes.criar_usuaria('sonia@teste.local', 'Sonia Admin', '11987654328');
select testes.criar_usuaria('ana@teste.local', 'Ana Teste', '11987654321');
select testes.criar_usuaria('bia@teste.local', 'Bia Teste', '11987654322');
select testes.criar_usuaria('zoe@teste.local', 'Zoe Teste', '11987654323');

create function pg_temp.uid(p_email text) returns uuid language sql stable as $$
  select id from auth.users where email = p_email
$$;
grant execute on function pg_temp.uid(text) to public;

select testes.promover_admin(pg_temp.uid('rachel@teste.local'));
select testes.promover_admin(pg_temp.uid('sonia@teste.local'));
select set_config('teste.rachel', pg_temp.uid('rachel@teste.local')::text, true);
select set_config('teste.ana_cli', (select id::text from public.clientes where user_id = pg_temp.uid('ana@teste.local')), true);
select set_config('teste.bia_cli', (select id::text from public.clientes where user_id = pg_temp.uid('bia@teste.local')), true);
-- Zoe excluiu a conta: ficha anonimizada
select private.anonimizar_conta(pg_temp.uid('zoe@teste.local'));
select set_config('teste.zoe_cli', (select id::text from public.clientes where anonimizado_em is not null), true);

-- Lia excluiu a conta (anonimizar_conta, como service_role): o futuro dela foi cancelado; o passado continua confirmado
select testes.criar_usuaria('lia@teste.local', 'Lia Teste', '11987654324');
insert into public.agendamentos (id, cliente_id, servico_id, inicio, duracao_min, intervalo_min, origem, preco_centavos, prazo_cancelamento_horas)
select v.id, (select id from public.clientes where user_id = pg_temp.uid('lia@teste.local')), '5e000000-0000-0000-0000-000000000001',
       v.inicio, 60, 15, 'site', 12000, 48
from (values
  ('11a00000-0000-0000-0000-000000000001'::uuid, (testes.proxima_data(1, 2) + time '09:00') at time zone 'America/Sao_Paulo'),
  ('11a00000-0000-0000-0000-000000000002', ((now() at time zone 'America/Sao_Paulo')::date - 15 + time '09:00') at time zone 'America/Sao_Paulo'),
  ('11a00000-0000-0000-0000-000000000003', ((now() at time zone 'America/Sao_Paulo')::date - 15 + time '11:00') at time zone 'America/Sao_Paulo')
) v(id, inicio);
select set_config('teste.lia', pg_temp.uid('lia@teste.local')::text, true);
select testes.como_servico();
select public.anonimizar_conta(current_setting('teste.lia')::uuid);
select testes.voltar();

-- bloqueio de um dia inteiro (a admin pode agendar nele)
insert into public.bloqueios (inicio, fim, motivo)
values ((testes.proxima_data(4, 1) + time '00:00') at time zone 'America/Sao_Paulo',
        (testes.proxima_data(4, 1) + 1 + time '00:00') at time zone 'America/Sao_Paulo', 'Folga');

-- status que nenhuma função de status deixa mudar: reagendado e recusado, e um pendente do mesmo grupo
insert into public.clientes (id, origem, nome) values ('c1000000-0000-0000-0000-000000000001', 'manual', 'Ficha Fixa');
insert into public.agendamentos (id, grupo_id, substitui_id, cliente_id, servico_id, inicio, duracao_min, intervalo_min, status, origem,
                                 preco_centavos, prazo_cancelamento_horas)
select v.id, v.grupo, v.subst, 'c1000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001',
       (testes.proxima_data(0, 3) + v.hora) at time zone 'America/Sao_Paulo', 60, 15, v.status::public.status_agendamento, 'manual', 12000, 48
from (values
  ('aa000000-0000-0000-0000-000000000001'::uuid, 'aa000000-0000-0000-0000-000000000001'::uuid, null::uuid, time '09:00', 'reagendado'),
  ('aa000000-0000-0000-0000-000000000002', 'aa000000-0000-0000-0000-000000000001', 'aa000000-0000-0000-0000-000000000001', '09:00', 'reagendamento_pendente'),
  ('aa000000-0000-0000-0000-000000000003', 'aa000000-0000-0000-0000-000000000003', null, '14:00', 'recusado')
) v(id, grupo, subst, hora, status);

-- ---------- Helpers ----------
create function pg_temp.passado(p_dias int) returns date language sql stable as $$
  select (now() at time zone 'America/Sao_Paulo')::date - p_dias
$$;
-- 'SQLSTATE|mensagem|detalhe'; 'sem erro' quando nada falha (o teste então reprova: nunca é vacuoso)
create function pg_temp.erro(p_sql text) returns text language plpgsql as $$
declare
  v_estado text; v_msg text; v_det text;
begin
  execute p_sql;
  return 'sem erro';
exception when others then
  get stacked diagnostics v_estado = returned_sqlstate, v_msg = message_text, v_det = pg_exception_detail;
  return v_estado || '|' || v_msg || '|' || coalesce(v_det, '');
end $$;
-- chama o envelope público e devolve o id do agendamento (serviço padrão: o ativo de 60 min)
create function pg_temp.nova(p_data date, p_hora time, p_cliente uuid default null, p_nome text default null,
                             p_celular text default null, p_email text default null, p_preco int default null,
                             p_servico uuid default '5e000000-0000-0000-0000-000000000001') returns uuid
language sql volatile as $$
  select (public.admin_criar_agendamento(p_servico, p_data, p_hora, p_cliente, p_nome, p_celular, p_email, p_preco)).id
$$;
create function pg_temp.alt(p_id uuid, p_status public.status_agendamento, p_motivo text default null) returns text
language sql volatile as $$ select (public.admin_alterar_status(p_id, p_status, p_motivo)).status::text $$;
create function pg_temp.cli(p_nome text) returns uuid language sql stable as $$ select id from public.clientes where nome = p_nome $$;
-- última linha do histórico e o histórico inteiro de um agendamento
create function pg_temp.ult(p_id uuid) returns text language sql volatile as $$
  select coalesce(status_anterior::text, '-') || '>' || status_novo || '|' || coalesce(motivo, '~')
  from public.historico_status where agendamento_id = p_id order by id desc limit 1
$$;
create function pg_temp.hist(p_id uuid) returns text language sql volatile as $$
  select string_agg(coalesce(status_anterior::text, '-') || '>' || status_novo || '|' || coalesce(motivo, '~'), ';' order by id)
  from public.historico_status where agendamento_id = p_id
$$;
grant execute on function pg_temp.passado(int), pg_temp.erro(text), pg_temp.nova(date, time, uuid, text, text, text, int, uuid),
  pg_temp.alt(uuid, public.status_agendamento, text), pg_temp.cli(text), pg_temp.ult(uuid), pg_temp.hist(uuid) to public;

-- chamadas inócuas para a matriz de permissão: a checagem vem antes de qualquer busca
create temp table chamadas (n int generated always as identity, funcao text, sql text);
grant select on chamadas to public;
insert into chamadas (funcao, sql) values
  ('admin_criar_agendamento', $q$select public.admin_criar_agendamento('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:00', null, 'Fulana Teste')$q$),
  ('admin_alterar_status', $q$select public.admin_alterar_status('aa000000-0000-0000-0000-0000000000ff', 'cancelado')$q$),
  ('admin_atualizar_cliente_manual', $q$select public.admin_atualizar_cliente_manual('c1000000-0000-0000-0000-000000000001', 'Outro Nome', null, null)$q$),
  ('admin_vincular_cliente', $q$select public.admin_vincular_cliente('c1000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000002')$q$),
  ('admin_anonimizar_ficha_manual', $q$select public.admin_anonimizar_ficha_manual('c1000000-0000-0000-0000-000000000001')$q$),
  ('admin_substituir_faixas', $q$select public.admin_substituir_faixas(testes.proxima_data(2, 1), testes.proxima_data(2, 1), '[]')$q$);

-- ---------- Quem não é admin ----------
select testes.como(pg_temp.uid('ana@teste.local'), 'aal2');
select is(pg_temp.erro(sql), '42501|ACESSO_NEGADO|Sem permissão para esta ação.', 'cliente (mesmo com aal2): ' || funcao || ' dá ACESSO_NEGADO')
from chamadas order by n;
select testes.voltar();

select testes.como(pg_temp.uid('rachel@teste.local'), 'aal1');
select is(pg_temp.erro(sql), '42501|ACESSO_NEGADO|Sem permissão para esta ação.', 'admin com aal1: ' || funcao || ' dá ACESSO_NEGADO')
from chamadas order by n;
select testes.voltar();

select testes.como_anon();
select is(pg_temp.erro(sql), '42501|permission denied for function ' || funcao || '|', 'anon: ' || funcao || ' dá 42501 (sem EXECUTE)')
from chamadas order by n;
select testes.voltar();

select testes.como_servico();
select is(pg_temp.erro(sql), '42501|permission denied for function ' || funcao || '|', 'service_role: ' || funcao || ' dá 42501 (sem EXECUTE)')
from chamadas order by n;
select testes.voltar();

-- ---------- admin_criar_agendamento ----------
select testes.como(pg_temp.uid('rachel@teste.local'), 'aal2');

-- ficha nova: nome aparado, celular só em dígitos
select set_config('teste.a1', (public.admin_criar_agendamento('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:00',
  p_nome => '  Marina Manual ', p_celular => '(11) 91234-5678', p_email => ' marina@exemplo.com ')).id::text, true);
select is(
  (select concat_ws('|', status, origem, preco_centavos, desconto_centavos, valor_final_centavos, duracao_min, intervalo_min,
                    prazo_cancelamento_horas, criado_por = current_setting('teste.rachel')::uuid,
                    inicio = (testes.proxima_data(2, 1) + time '10:00') at time zone 'America/Sao_Paulo')
   from public.agendamentos where id = current_setting('teste.a1')::uuid),
  'confirmado|manual|12000|0|12000|60|15|48|t|t',
  'ficha nova: agendamento confirmado, origem manual, fotografia do serviço, criado_por = a admin, instante em hora de São Paulo');
select is(
  (select concat_ws('|', c.origem, c.user_id is null, c.nome, c.celular, c.email)
   from public.agendamentos a join public.clientes c on c.id = a.cliente_id where a.id = current_setting('teste.a1')::uuid),
  'manual|t|Marina Manual|11912345678|marina@exemplo.com',
  'ficha nova: origem manual, sem conta, nome e e-mail aparados, celular só em dígitos');
select is(pg_temp.ult(current_setting('teste.a1')::uuid), '->confirmado|~', 'a criação deixa a linha inicial no histórico');

-- ficha só com nome; celular com +55 e em branco
select set_config('teste.a3', pg_temp.nova(testes.proxima_data(2, 1), '14:00', p_nome => 'Só Nome', p_celular => '  ', p_email => '')::text, true);
select set_config('teste.a4', pg_temp.nova(testes.proxima_data(2, 1), '16:00', p_nome => 'Com Mais55', p_celular => '+55 (11) 91234-5679')::text, true);
select is(
  (select concat_ws('|', c.nome, c.celular is null, c.email is null)
   from public.agendamentos a join public.clientes c on c.id = a.cliente_id where a.id = current_setting('teste.a3')::uuid),
  'Só Nome|t|t', 'ficha nova só com nome: celular e e-mail em branco viram NULL');
select is(
  (select c.celular from public.agendamentos a join public.clientes c on c.id = a.cliente_id where a.id = current_setting('teste.a4')::uuid),
  '11912345679', 'ficha nova: o +55 sai do celular de 13 dígitos');

-- cliente existente: nenhuma ficha nova
select set_config('teste.fichas', (select count(*) from public.clientes)::text, true);
select set_config('teste.a2', pg_temp.nova(testes.proxima_data(3, 1), '09:00', p_cliente => current_setting('teste.ana_cli')::uuid)::text, true);
select is(
  (select concat_ws('|', cliente_id = current_setting('teste.ana_cli')::uuid, origem, status, preco_centavos)
   from public.agendamentos where id = current_setting('teste.a2')::uuid),
  't|manual|confirmado|12000', 'cliente existente: agendamento na ficha dela, origem manual, preço do serviço');
select is((select count(*) from public.clientes), current_setting('teste.fichas')::bigint, 'cliente existente: nenhuma ficha nova');

-- preço combinado
select set_config('teste.a5', pg_temp.nova(testes.proxima_data(3, 1), '11:00', p_cliente => current_setting('teste.bia_cli')::uuid, p_preco => 9990)::text, true);
select set_config('teste.a6', pg_temp.nova(testes.proxima_data(3, 1), '13:00', p_cliente => current_setting('teste.bia_cli')::uuid, p_preco => 0)::text, true);
select is(
  (select concat_ws('|', preco_centavos, desconto_centavos, valor_final_centavos) from public.agendamentos where id = current_setting('teste.a5')::uuid),
  '9990|0|9990', 'preço combinado substitui o do serviço');
select is((select preco_centavos from public.agendamentos where id = current_setting('teste.a6')::uuid), 0, 'preço combinado pode ser zero');
select is((select preco_centavos from public.servicos where id = '5e000000-0000-0000-0000-000000000001'), 12000,
  'o preço combinado não mexe no preço do serviço');

-- a admin passa por cima de faixa, bloqueio, grade e antecedência
select set_config('teste.a7', pg_temp.nova(testes.proxima_data(4, 1), '03:30', p_cliente => current_setting('teste.ana_cli')::uuid)::text, true);
select set_config('teste.a8', pg_temp.nova(pg_temp.passado(5), '10:07', p_cliente => current_setting('teste.ana_cli')::uuid)::text, true);
select is(
  (select inicio = (testes.proxima_data(4, 1) + time '03:30') at time zone 'America/Sao_Paulo' from public.agendamentos where id = current_setting('teste.a7')::uuid),
  true, 'horário fora da faixa, fora da grade e dentro de um bloqueio é aceito');
select is(
  (select inicio = (pg_temp.passado(5) + time '10:07') at time zone 'America/Sao_Paulo' from public.agendamentos where id = current_setting('teste.a8')::uuid),
  true, 'horário no passado e fora da grade é aceito');

-- sobreposição: nunca (o primeiro agendamento ocupa 10:00 a 11:15, folga incluída)
select is(pg_temp.erro($q$select pg_temp.nova(testes.proxima_data(2, 1), '10:00', p_cliente => current_setting('teste.ana_cli')::uuid)$q$),
  'P0001|HORARIO_INDISPONIVEL|Esse horário acabou de ser reservado. Escolha outro abaixo.', 'sobreposição: mesmo horário');
select is(pg_temp.erro($q$select pg_temp.nova(testes.proxima_data(2, 1), '10:30', p_cliente => current_setting('teste.ana_cli')::uuid)$q$),
  'P0001|HORARIO_INDISPONIVEL|Esse horário acabou de ser reservado. Escolha outro abaixo.', 'sobreposição: no meio do atendimento');
select is(pg_temp.erro($q$select pg_temp.nova(testes.proxima_data(2, 1), '11:10', p_cliente => current_setting('teste.ana_cli')::uuid)$q$),
  'P0001|HORARIO_INDISPONIVEL|Esse horário acabou de ser reservado. Escolha outro abaixo.', 'sobreposição: dentro da folga de 15 min');
select is(pg_temp.erro($q$select pg_temp.nova(testes.proxima_data(2, 1), '10:00', p_nome => 'Orfa Teste', p_celular => '11912345600')$q$),
  'P0001|HORARIO_INDISPONIVEL|Esse horário acabou de ser reservado. Escolha outro abaixo.', 'sobreposição com ficha nova: também recusada');
select is((select count(*) from public.clientes where nome = 'Orfa Teste'), 0::bigint,
  'sobreposição com ficha nova: a ficha não fica órfã (a chamada inteira é desfeita)');
select set_config('teste.a9', pg_temp.nova(testes.proxima_data(2, 1), '11:15', p_cliente => current_setting('teste.ana_cli')::uuid)::text, true);
select is(
  (select inicio = (testes.proxima_data(2, 1) + time '11:15') at time zone 'America/Sao_Paulo' from public.agendamentos where id = current_setting('teste.a9')::uuid),
  true, 'encostar na folga é permitido (11:15)');

-- serviço, horário e preço
select is(pg_temp.erro($q$select pg_temp.nova(testes.proxima_data(5, 1), '09:00', p_cliente => current_setting('teste.ana_cli')::uuid,
    p_servico => '5e000000-0000-0000-0000-000000000002')$q$),
  'P0001|SERVICO_INDISPONIVEL|Esse serviço não está disponível. Escolha outro.', 'serviço inativo: a admin também não agenda');
select is(pg_temp.erro($q$select pg_temp.nova(testes.proxima_data(5, 1), '09:00', p_cliente => current_setting('teste.ana_cli')::uuid,
    p_servico => '5e0000ff-0000-0000-0000-000000000002')$q$),
  'P0001|SERVICO_INDISPONIVEL|Esse serviço não está disponível. Escolha outro.', 'serviço que não existe');
select is(pg_temp.erro($q$select pg_temp.nova(testes.proxima_data(5, 1), '09:00:30', p_cliente => current_setting('teste.ana_cli')::uuid)$q$),
  'P0001|HORARIO_INDISPONIVEL|Esse horário acabou de ser reservado. Escolha outro abaixo.', 'hora com segundos');
select is(pg_temp.erro($q$select pg_temp.nova(null, '09:00', p_cliente => current_setting('teste.ana_cli')::uuid)$q$),
  'P0001|HORARIO_INDISPONIVEL|Esse horário acabou de ser reservado. Escolha outro abaixo.', 'data nula');
select is(pg_temp.erro($q$select pg_temp.nova(testes.proxima_data(5, 1), '09:00', p_cliente => current_setting('teste.ana_cli')::uuid, p_preco => -1)$q$),
  'P0001|PRECO_INVALIDO|Informe um valor entre R$ 0 e R$ 100.000.', 'preço negativo');
select is(pg_temp.erro($q$select pg_temp.nova(testes.proxima_data(5, 1), '09:00', p_cliente => current_setting('teste.ana_cli')::uuid, p_preco => 10000001)$q$),
  'P0001|PRECO_INVALIDO|Informe um valor entre R$ 0 e R$ 100.000.', 'preço acima de R$ 100.000');
select is((select count(*) from public.agendamentos
           where inicio = (testes.proxima_data(5, 1) + time '09:00') at time zone 'America/Sao_Paulo'), 0::bigint,
  'nenhuma das chamadas inválidas deixou agendamento');

-- cliente
select is(pg_temp.erro($q$select pg_temp.nova(testes.proxima_data(5, 1), '09:00', p_cliente => current_setting('teste.ana_cli')::uuid, p_nome => 'Outra Pessoa')$q$),
  'P0001|CLIENTE_AMBIGUO|Informe a cliente cadastrada ou o nome de uma nova, não os dois.', 'cliente e nome juntos');
select is(pg_temp.erro($q$select pg_temp.nova(testes.proxima_data(5, 1), '09:00', p_cliente => current_setting('teste.ana_cli')::uuid, p_celular => '11912345678')$q$),
  'P0001|CLIENTE_AMBIGUO|Informe a cliente cadastrada ou o nome de uma nova, não os dois.', 'cliente e celular juntos');
select is(pg_temp.erro($q$select pg_temp.nova(testes.proxima_data(5, 1), '09:00', p_cliente => current_setting('teste.ana_cli')::uuid, p_email => 'a@b.com')$q$),
  'P0001|CLIENTE_AMBIGUO|Informe a cliente cadastrada ou o nome de uma nova, não os dois.', 'cliente e e-mail juntos');
select is(pg_temp.erro($q$select pg_temp.nova(testes.proxima_data(5, 1), '09:00', p_cliente => 'c1ffffff-0000-0000-0000-000000000001')$q$),
  'P0001|CLIENTE_NAO_ENCONTRADO|Não encontramos essa cliente.', 'cliente que não existe');
select is(pg_temp.erro($q$select pg_temp.nova(testes.proxima_data(5, 1), '09:00', p_cliente => current_setting('teste.zoe_cli')::uuid)$q$),
  'P0001|CLIENTE_NAO_ENCONTRADO|Não encontramos essa cliente.', 'ficha anonimizada não recebe agendamento');
select is(pg_temp.erro($q$select pg_temp.nova(testes.proxima_data(5, 1), '09:00')$q$),
  'P0001|NOME_INVALIDO|Informe o nome, com pelo menos 2 letras.', 'sem cliente e sem nome');

-- ficha nova inválida (nenhuma das tentativas pode deixar ficha)
select is(pg_temp.erro(format($q$select pg_temp.nova(testes.proxima_data(5, 1), '09:00', p_nome => %L)$q$, v.nome)), v.esperado, v.caso)
from (values
  ('', 'P0001|NOME_INVALIDO|Informe o nome, com pelo menos 2 letras.', 'nome vazio'),
  (' A ', 'P0001|NOME_INVALIDO|Informe o nome, com pelo menos 2 letras.', 'nome de 1 letra'),
  (repeat('x', 81), 'P0001|NOME_INVALIDO|Informe o nome, com pelo menos 2 letras.', 'nome de 81 letras')) v(nome, esperado, caso);
select is(pg_temp.erro(format($q$select pg_temp.nova(testes.proxima_data(5, 1), '09:00', p_nome => 'Fulana Teste', p_celular => %L)$q$, v.celular)),
  'P0001|CELULAR_INVALIDO|Digite o celular com DDD, por exemplo 11 91234-5678.', 'celular inválido: ' || v.caso)
from (values ('123456', 'curto'), ('119123456789', '12 dígitos sem 55'), ('abc', 'sem dígitos'), ('01912345678', 'DDD com zero')) v(celular, caso);
select is(pg_temp.erro(format($q$select pg_temp.nova(testes.proxima_data(5, 1), '09:00', p_nome => 'Fulana Teste', p_email => %L)$q$, v.email)),
  'P0001|EMAIL_INVALIDO|Digite um e-mail válido, por exemplo ana@exemplo.com.', 'e-mail inválido: ' || v.caso)
from (values ('semarroba', 'sem @'), ('@exemplo.com', '@ na primeira posição'), (repeat('a', 250) || '@b.co', 'mais de 254 caracteres')) v(email, caso);
select is((select count(*) from public.clientes where nome = 'Fulana Teste'), 0::bigint, 'ficha inválida nunca é criada');


-- ---------- admin_alterar_status ----------
select set_config('teste.ap', pg_temp.nova(pg_temp.passado(10), '09:00', p_cliente => current_setting('teste.bia_cli')::uuid)::text, true);

select is(pg_temp.alt(current_setting('teste.ap')::uuid, 'concluido', 'Atendimento feito'), 'concluido', 'confirmado vira concluido (já passou do início)');
select is(pg_temp.ult(current_setting('teste.ap')::uuid), 'confirmado>concluido|Atendimento feito', 'histórico: confirmado para concluido, com o motivo');
select is(pg_temp.alt(current_setting('teste.ap')::uuid, 'faltou', 'Cliente não veio'), 'faltou', 'concluido vira faltou');
select is(pg_temp.ult(current_setting('teste.ap')::uuid), 'concluido>faltou|Cliente não veio', 'histórico: concluido para faltou, com o motivo');
select is(pg_temp.alt(current_setting('teste.ap')::uuid, 'concluido'), 'concluido', 'faltou vira concluido');
select is(pg_temp.ult(current_setting('teste.ap')::uuid), 'faltou>concluido|~', 'histórico: sem motivo, motivo nulo');
select is(pg_temp.alt(current_setting('teste.ap')::uuid, 'confirmado', 'Reaberto por engano'), 'confirmado', 'concluido volta a confirmado');
select is(pg_temp.ult(current_setting('teste.ap')::uuid), 'concluido>confirmado|Reaberto por engano', 'histórico: concluido para confirmado, com o motivo');
select is(pg_temp.alt(current_setting('teste.ap')::uuid, 'faltou'), 'faltou', 'confirmado vira faltou');
select is(pg_temp.ult(current_setting('teste.ap')::uuid), 'confirmado>faltou|~', 'histórico: confirmado para faltou, sem motivo');
select is(pg_temp.alt(current_setting('teste.ap')::uuid, 'confirmado', 'Voltou a valer'), 'confirmado', 'faltou volta a confirmado');
select is(pg_temp.ult(current_setting('teste.ap')::uuid), 'faltou>confirmado|Voltou a valer', 'histórico: faltou para confirmado, com o motivo');
select is(current_setting('app.motivo_status', true), '', 'o motivo não vaza para a próxima mudança (a configuração volta a vazio)');
select is(pg_temp.erro($q$select pg_temp.alt(current_setting('teste.ap')::uuid, 'confirmado', 'de novo')$q$), 'P0001|TRANSICAO_INVALIDA|Esse status não pode ser escolhido agora.', 'o mesmo status duas vezes: TRANSICAO_INVALIDA');
select is(pg_temp.ult(current_setting('teste.ap')::uuid), 'faltou>confirmado|Voltou a valer', 'o status repetido não deixa linha no histórico');
select is(pg_temp.alt(current_setting('teste.ap')::uuid, 'cancelado', 'Cliente desistiu'), 'cancelado', 'confirmado vira cancelado');
select is(pg_temp.ult(current_setting('teste.ap')::uuid), 'confirmado>cancelado|Cliente desistiu', 'histórico: confirmado para cancelado, com o motivo');
select is(pg_temp.erro(format($q$select pg_temp.alt(current_setting('teste.ap')::uuid, %L)$q$, v.alvo)), 'P0001|TRANSICAO_INVALIDA|Esse status não pode ser escolhido agora.', 'cancelado para ' || v.alvo || ' não vale')
from (values ('concluido'), ('faltou'), ('cancelado')) v(alvo);
select is(pg_temp.alt(current_setting('teste.ap')::uuid, 'confirmado', 'Reativado'), 'confirmado', 'cancelado volta a confirmado quando o horário está livre');
select is(pg_temp.hist(current_setting('teste.ap')::uuid),
  '->confirmado|~;confirmado>concluido|Atendimento feito;concluido>faltou|Cliente não veio;faltou>concluido|~;concluido>confirmado|Reaberto por engano;confirmado>faltou|~;faltou>confirmado|Voltou a valer;confirmado>cancelado|Cliente desistiu;cancelado>confirmado|Reativado',
  'o histórico guarda cada mudança, na ordem, com o motivo');
select is((select concat_ws('|', count(*), bool_and(alterado_por = current_setting('teste.rachel')::uuid))
           from public.historico_status where agendamento_id = current_setting('teste.ap')::uuid),
  '9|t', 'toda linha do histórico tem alterado_por = a admin');

-- concluido e faltou só depois do início; os outros alvos não existem
select set_config('teste.af', pg_temp.nova(testes.proxima_data(5, 1), '09:00', p_cliente => current_setting('teste.ana_cli')::uuid)::text, true);
select is(pg_temp.erro(format($q$select pg_temp.alt(current_setting('teste.af')::uuid, %L)$q$, v.alvo)), 'P0001|TRANSICAO_INVALIDA|Esse status não pode ser escolhido agora.', v.alvo || ' antes do início: TRANSICAO_INVALIDA')
from (values ('concluido'), ('faltou')) v(alvo);
select is(pg_temp.erro(format($q$select pg_temp.alt(current_setting('teste.af')::uuid, %L)$q$, v.alvo)), 'P0001|TRANSICAO_INVALIDA|Esse status não pode ser escolhido agora.', 'confirmado para ' || v.alvo || ' não vale')
from (values ('reagendamento_pendente'), ('reagendado'), ('recusado')) v(alvo);
select is(pg_temp.erro($q$select public.admin_alterar_status(current_setting('teste.af')::uuid, null)$q$), 'P0001|TRANSICAO_INVALIDA|Esse status não pode ser escolhido agora.', 'status nulo: TRANSICAO_INVALIDA');
select is((select status::text from public.agendamentos where id = current_setting('teste.af')::uuid), 'confirmado', 'as recusas deixam o agendamento como estava');
select is(pg_temp.hist(current_setting('teste.af')::uuid), '->confirmado|~', 'e não deixam linha no histórico');
select is(pg_temp.alt(current_setting('teste.af')::uuid, 'cancelado', repeat('x', 600)), 'cancelado', 'cancelar antes do início vale');
select is((select char_length(motivo) from public.historico_status where agendamento_id = current_setting('teste.af')::uuid and status_novo = 'cancelado'),
  500, 'motivo com mais de 500 caracteres é cortado em 500');

-- estados que nenhuma função de status altera
select is(pg_temp.erro(format($q$select pg_temp.alt(%L::uuid, 'confirmado')$q$, v.id)), 'P0001|TRANSICAO_INVALIDA|Esse status não pode ser escolhido agora.', 'de ' || v.status || ' não se sai nesta fatia')
from (values ('aa000000-0000-0000-0000-000000000001', 'reagendado'), ('aa000000-0000-0000-0000-000000000002', 'reagendamento_pendente'),
             ('aa000000-0000-0000-0000-000000000003', 'recusado')) v(id, status);
select is(pg_temp.erro($q$select pg_temp.alt('aa000000-0000-0000-0000-0000000000ff', 'cancelado')$q$),
  'P0001|AGENDAMENTO_NAO_ENCONTRADO|Não encontramos esse agendamento.', 'agendamento que não existe');
select is(pg_temp.erro($q$select public.admin_alterar_status(null, 'cancelado')$q$),
  'P0001|AGENDAMENTO_NAO_ENCONTRADO|Não encontramos esse agendamento.', 'id nulo');

-- ficha anonimizada (conta excluída): nada volta a confirmado; cancelar e fechar o atendimento continuam valendo
select is(pg_temp.hist('11a00000-0000-0000-0000-000000000001'), '->confirmado|~;confirmado>cancelado|conta excluída',
  'anonimizar_conta cancelou o futuro da Lia com o motivo "conta excluída"');
select is(pg_temp.erro($q$select pg_temp.alt('11a00000-0000-0000-0000-000000000001', 'confirmado')$q$), 'P0001|TRANSICAO_INVALIDA|Esse status não pode ser escolhido agora.',
  'ficha anonimizada: cancelado para confirmado dá TRANSICAO_INVALIDA');
select is((select status::text from public.agendamentos where id = '11a00000-0000-0000-0000-000000000001'), 'cancelado',
  'ficha anonimizada: o agendamento continua cancelado');
select is(pg_temp.hist('11a00000-0000-0000-0000-000000000001'), '->confirmado|~;confirmado>cancelado|conta excluída',
  'ficha anonimizada: a recusa não deixa linha no histórico');
select is(pg_temp.alt('11a00000-0000-0000-0000-000000000002', 'faltou'), 'faltou', 'ficha anonimizada: o passado ainda vira faltou');
select is(pg_temp.alt('11a00000-0000-0000-0000-000000000002', 'concluido'), 'concluido', 'ficha anonimizada: e depois concluido');
select is(pg_temp.erro($q$select pg_temp.alt('11a00000-0000-0000-0000-000000000002', 'confirmado')$q$), 'P0001|TRANSICAO_INVALIDA|Esse status não pode ser escolhido agora.',
  'ficha anonimizada: concluido para confirmado dá TRANSICAO_INVALIDA');
select is((select status::text from public.agendamentos where id = '11a00000-0000-0000-0000-000000000002'), 'concluido',
  'ficha anonimizada: o agendamento continua concluido');
select is(pg_temp.alt('11a00000-0000-0000-0000-000000000003', 'cancelado'), 'cancelado', 'ficha anonimizada: o passado ainda pode ser cancelado');

-- cancelado volta a confirmado só se o horário continua livre
select set_config('teste.ax', pg_temp.nova(pg_temp.passado(9), '09:00', p_cliente => current_setting('teste.ana_cli')::uuid)::text, true);
select is(pg_temp.alt(current_setting('teste.ax')::uuid, 'cancelado'), 'cancelado', 'cancelado libera o horário');
select set_config('teste.ay', pg_temp.nova(pg_temp.passado(9), '09:00', p_cliente => current_setting('teste.bia_cli')::uuid)::text, true);
select is(pg_temp.erro($q$select pg_temp.alt(current_setting('teste.ax')::uuid, 'confirmado')$q$), 'P0001|HORARIO_INDISPONIVEL|Esse horário acabou de ser reservado. Escolha outro abaixo.',
  'cancelado para confirmado com o horário ocupado nesse meio tempo: HORARIO_INDISPONIVEL');
select is((select status::text from public.agendamentos where id = current_setting('teste.ax')::uuid), 'cancelado', 'a recusa deixa o agendamento cancelado');
select is(pg_temp.ult(current_setting('teste.ax')::uuid), 'confirmado>cancelado|~', 'e sem linha nova no histórico');
select is(pg_temp.alt(current_setting('teste.ay')::uuid, 'cancelado'), 'cancelado', 'quem ocupava o horário desiste');
select is(pg_temp.alt(current_setting('teste.ax')::uuid, 'confirmado', 'Horário livre de novo'), 'confirmado', 'cancelado para confirmado com o horário livre');
select is(pg_temp.ult(current_setting('teste.ax')::uuid), 'cancelado>confirmado|Horário livre de novo', 'histórico da reativação');
-- faltou não ocupa a agenda: voltar a confirmado ou concluido também não atropela ninguém
select is(pg_temp.alt(current_setting('teste.ax')::uuid, 'faltou'), 'faltou', 'faltou libera o horário');
select set_config('teste.az', pg_temp.nova(pg_temp.passado(9), '09:00', p_cliente => current_setting('teste.bia_cli')::uuid)::text, true);
select is(pg_temp.erro($q$select pg_temp.alt(current_setting('teste.ax')::uuid, 'confirmado')$q$), 'P0001|HORARIO_INDISPONIVEL|Esse horário acabou de ser reservado. Escolha outro abaixo.',
  'faltou para confirmado com o horário ocupado: HORARIO_INDISPONIVEL');
select is(pg_temp.erro($q$select pg_temp.alt(current_setting('teste.ax')::uuid, 'concluido')$q$), 'P0001|HORARIO_INDISPONIVEL|Esse horário acabou de ser reservado. Escolha outro abaixo.',
  'faltou para concluido com o horário ocupado: HORARIO_INDISPONIVEL');

-- ---------- admin_atualizar_cliente_manual ----------
select set_config('teste.marina', (select cliente_id::text from public.agendamentos where id = current_setting('teste.a1')::uuid), true);
select is(
  (select concat_ws('|', r.nome, r.celular, r.email, r.origem) from public.admin_atualizar_cliente_manual(
     current_setting('teste.marina')::uuid, '  Marina M. ', '+55 11 91234-0000', ' m@exemplo.com ') r),
  'Marina M.|11912340000|m@exemplo.com|manual', 'ficha manual: nome aparado, celular só em dígitos e e-mail aparado');
select is((select concat_ws('|', nome, celular, email) from public.clientes where id = current_setting('teste.marina')::uuid),
  'Marina M.|11912340000|m@exemplo.com', 'a alteração foi gravada');
select is(
  (select concat_ws('|', r.nome, r.celular is null, r.email is null) from public.admin_atualizar_cliente_manual(
     current_setting('teste.marina')::uuid, 'Marina M.', null, null) r),
  'Marina M.|t|t', 'celular e e-mail nulos limpam os campos');
select is(pg_temp.erro(format($q$select public.admin_atualizar_cliente_manual(%L::uuid, 'Outro Nome', null, null)$q$, current_setting('teste.ana_cli'))),
  'P0001|FICHA_COM_CONTA|Esta cliente tem conta e só ela altera os próprios dados.', 'ficha com conta: FICHA_COM_CONTA');
select is((select nome from public.clientes where id = current_setting('teste.ana_cli')::uuid), 'Ana Teste', 'a ficha com conta não mudou');
select is(pg_temp.erro($q$select public.admin_atualizar_cliente_manual('c1ffffff-0000-0000-0000-000000000001', 'Outro Nome', null, null)$q$),
  'P0001|CLIENTE_NAO_ENCONTRADO|Não encontramos essa cliente.', 'ficha que não existe');
select is(pg_temp.erro(format($q$select public.admin_atualizar_cliente_manual(%L::uuid, 'Outro Nome', null, null)$q$, current_setting('teste.zoe_cli'))),
  'P0001|CLIENTE_NAO_ENCONTRADO|Não encontramos essa cliente.', 'ficha anonimizada');
select is(pg_temp.erro(format($q$select public.admin_atualizar_cliente_manual(%L::uuid, %L, %L, %L)$q$, current_setting('teste.marina'), v.nome, v.celular, v.email)),
  v.esperado, v.caso)
from (values
  (null, '11912345678', null, 'P0001|NOME_INVALIDO|Informe o nome, com pelo menos 2 letras.', 'atualizar com nome nulo'),
  ('A', '11912345678', null, 'P0001|NOME_INVALIDO|Informe o nome, com pelo menos 2 letras.', 'atualizar com nome de 1 letra'),
  ('Marina', '12345', null, 'P0001|CELULAR_INVALIDO|Digite o celular com DDD, por exemplo 11 91234-5678.', 'atualizar com celular curto'),
  ('Marina', null, 'semarroba', 'P0001|EMAIL_INVALIDO|Digite um e-mail válido, por exemplo ana@exemplo.com.', 'atualizar com e-mail sem @')
) v(nome, celular, email, esperado, caso);
select is((select nome from public.clientes where id = current_setting('teste.marina')::uuid), 'Marina M.', 'as recusas não mudam a ficha');

-- ---------- admin_vincular_cliente ----------
select set_config('teste.m1', pg_temp.nova(pg_temp.passado(20), '09:00', p_nome => 'Manu Manual')::text, true);
select set_config('teste.manu', (select cliente_id::text from public.agendamentos where id = current_setting('teste.m1')::uuid), true);
select set_config('teste.m2', pg_temp.nova(pg_temp.passado(20), '11:00', p_cliente => current_setting('teste.manu')::uuid)::text, true);
select set_config('teste.n1', pg_temp.nova(pg_temp.passado(21), '09:00', p_nome => 'Nina Manual')::text, true);
select set_config('teste.nina', (select cliente_id::text from public.agendamentos where id = current_setting('teste.n1')::uuid), true);

select is(pg_temp.erro(format($q$select public.admin_vincular_cliente(%L::uuid, %L::uuid)$q$, v.a, v.b)), v.esperado, v.caso)
from (values
  (current_setting('teste.manu'), current_setting('teste.nina'), 'P0001|FICHA_INVALIDA|Escolha uma ficha manual e uma ficha com conta.', 'duas fichas manuais'),
  (current_setting('teste.ana_cli'), current_setting('teste.bia_cli'), 'P0001|FICHA_INVALIDA|Escolha uma ficha manual e uma ficha com conta.', 'duas fichas com conta'),
  (current_setting('teste.ana_cli'), current_setting('teste.manu'), 'P0001|FICHA_INVALIDA|Escolha uma ficha manual e uma ficha com conta.', 'ordem trocada (conta, manual)'),
  (current_setting('teste.manu'), current_setting('teste.manu'), 'P0001|FICHA_INVALIDA|Escolha uma ficha manual e uma ficha com conta.', 'a mesma ficha nos dois lados'),
  (current_setting('teste.manu'), current_setting('teste.zoe_cli'), 'P0001|FICHA_INVALIDA|Escolha uma ficha manual e uma ficha com conta.', 'ficha anonimizada como destino'),
  (current_setting('teste.manu'), 'c1ffffff-0000-0000-0000-000000000001', 'P0001|CLIENTE_NAO_ENCONTRADO|Não encontramos essa cliente.', 'destino que não existe'),
  ('c1ffffff-0000-0000-0000-000000000001', current_setting('teste.ana_cli'), 'P0001|CLIENTE_NAO_ENCONTRADO|Não encontramos essa cliente.', 'origem que não existe')
) v(a, b, esperado, caso);
select is(pg_temp.erro($q$select public.admin_vincular_cliente(null, null)$q$),
  'P0001|CLIENTE_NAO_ENCONTRADO|Não encontramos essa cliente.', 'ids nulos');
select is((select count(*) from public.agendamentos where cliente_id = current_setting('teste.manu')::uuid), 2::bigint,
  'as recusas não movem agendamento nenhum');

select is(pg_temp.erro(format($q$select public.admin_vincular_cliente(%L::uuid, %L::uuid)$q$, current_setting('teste.manu'), current_setting('teste.ana_cli'))),
  'sem erro', 'vincular a ficha manual à conta funciona');
select is((select count(*) from public.clientes where id = current_setting('teste.manu')::uuid), 0::bigint, 'a ficha manual some');
select is((select count(*) from public.agendamentos where id in (current_setting('teste.m1')::uuid, current_setting('teste.m2')::uuid)
           and cliente_id = current_setting('teste.ana_cli')::uuid), 2::bigint, 'os 2 agendamentos passam para a ficha da conta');
select is((select cliente_id from public.agendamentos where id = current_setting('teste.n1')::uuid), current_setting('teste.nina')::uuid,
  'agendamento de outra ficha manual não é tocado');
select is(pg_temp.hist(current_setting('teste.m1')::uuid) || '#' || pg_temp.hist(current_setting('teste.m2')::uuid), '->confirmado|~#->confirmado|~',
  'o histórico dos agendamentos movidos fica como estava');

-- ---------- admin_anonimizar_ficha_manual ----------
select set_config('teste.o1', pg_temp.nova(testes.proxima_data(2, 1), '18:00', p_nome => 'Olga Manual', p_celular => '11912345600', p_email => 'olga@exemplo.com')::text, true);
select set_config('teste.olga', (select cliente_id::text from public.agendamentos where id = current_setting('teste.o1')::uuid), true);
select set_config('teste.o2', pg_temp.nova(testes.proxima_data(3, 1), '18:00', p_cliente => current_setting('teste.olga')::uuid)::text, true);
select set_config('teste.o3', pg_temp.nova(pg_temp.passado(6), '18:00', p_cliente => current_setting('teste.olga')::uuid)::text, true);
select set_config('teste.o4', pg_temp.nova(testes.proxima_data(2, 1), '19:30', p_cliente => current_setting('teste.nina')::uuid)::text, true);

select is(pg_temp.erro(format($q$select public.admin_anonimizar_ficha_manual(%L::uuid)$q$, v.id)), v.esperado, v.caso)
from (values
  ('c1ffffff-0000-0000-0000-000000000001', 'P0001|CLIENTE_NAO_ENCONTRADO|Não encontramos essa cliente.', 'ficha que não existe'),
  (current_setting('teste.zoe_cli'), 'P0001|CLIENTE_NAO_ENCONTRADO|Não encontramos essa cliente.', 'ficha já anonimizada'),
  (current_setting('teste.bia_cli'), 'P0001|FICHA_COM_CONTA|Esta cliente tem conta e só ela exclui os próprios dados.', 'ficha com conta')
) v(id, esperado, caso);
select is(pg_temp.erro($q$select public.admin_anonimizar_ficha_manual(null)$q$),
  'P0001|CLIENTE_NAO_ENCONTRADO|Não encontramos essa cliente.', 'anonimizar com id nulo');

select is(pg_temp.erro(format($q$select public.admin_anonimizar_ficha_manual(%L::uuid)$q$, current_setting('teste.olga'))),
  'sem erro', 'anonimizar a ficha manual funciona');
select is((select concat_ws('|', nome is null, email is null, celular is null, anonimizado_em is not null)
           from public.clientes where id = current_setting('teste.olga')::uuid), 't|t|t|t', 'a ficha fica sem dados pessoais e anonimizada');
select is((select string_agg(status::text, ',' order by inicio) from public.agendamentos where id in (current_setting('teste.o1')::uuid, current_setting('teste.o2')::uuid)),
  'cancelado,cancelado', 'as reservas futuras da ficha foram canceladas');
select is(pg_temp.ult(current_setting('teste.o1')::uuid), 'confirmado>cancelado|ficha apagada a pedido', 'o histórico registra o motivo');
select is((select status::text from public.agendamentos where id = current_setting('teste.o3')::uuid), 'confirmado', 'a reserva passada da ficha fica intacta');
select is((select status::text from public.agendamentos where id = current_setting('teste.o4')::uuid), 'confirmado', 'reserva de outra ficha não é tocada');
select is(pg_temp.erro(format($q$select public.admin_anonimizar_ficha_manual(%L::uuid)$q$, current_setting('teste.olga'))),
  'P0001|CLIENTE_NAO_ENCONTRADO|Não encontramos essa cliente.', 'a segunda chamada dá CLIENTE_NAO_ENCONTRADO');

-- ---------- Admin removida: o mesmo JWT aal2 perde o acesso na hora ----------
select testes.voltar();
select testes.como(pg_temp.uid('sonia@teste.local'), 'aal2');
select is(pg_temp.erro($q$select public.admin_alterar_status('aa000000-0000-0000-0000-0000000000ff', 'cancelado')$q$),
  'P0001|AGENDAMENTO_NAO_ENCONTRADO|Não encontramos esse agendamento.', 'enquanto tem a linha em private.admins, a segunda admin passa da checagem');
select testes.voltar();
delete from private.admins where user_id = pg_temp.uid('sonia@teste.local');
select testes.como(pg_temp.uid('sonia@teste.local'), 'aal2');
select is(pg_temp.erro(sql), '42501|ACESSO_NEGADO|Sem permissão para esta ação.', 'admin removida, mesmo JWT aal2: ' || funcao || ' dá ACESSO_NEGADO')
from chamadas order by n;
select testes.voltar();

-- ---------- Grants e estrutura ----------
select is(
  (select array_agg(fn || '=' || has_function_privilege('anon', fn, 'EXECUTE')::int || has_function_privilege('authenticated', fn, 'EXECUTE')::int
                    || has_function_privilege('service_role', fn, 'EXECUTE')::int order by n)
   from unnest(array[
     'public.admin_criar_agendamento(uuid,date,time,uuid,text,text,text,int)', 'private.admin_criar_agendamento(uuid,date,time,uuid,text,text,text,int)',
     'public.admin_alterar_status(uuid,public.status_agendamento,text)', 'private.admin_alterar_status(uuid,public.status_agendamento,text)',
     'public.admin_atualizar_cliente_manual(uuid,text,text,text)', 'private.admin_atualizar_cliente_manual(uuid,text,text,text)',
     'public.admin_vincular_cliente(uuid,uuid)', 'private.admin_vincular_cliente(uuid,uuid)',
     'public.admin_anonimizar_ficha_manual(uuid)', 'private.admin_anonimizar_ficha_manual(uuid)',
     'public.admin_substituir_faixas(date,date,jsonb)', 'private.admin_substituir_faixas(date,date,jsonb)',
     'private.validar_ficha_manual(text,text,text)']) with ordinality t(fn, n)),
  array['public.admin_criar_agendamento(uuid,date,time,uuid,text,text,text,int)=010', 'private.admin_criar_agendamento(uuid,date,time,uuid,text,text,text,int)=010',
        'public.admin_alterar_status(uuid,public.status_agendamento,text)=010', 'private.admin_alterar_status(uuid,public.status_agendamento,text)=010',
        'public.admin_atualizar_cliente_manual(uuid,text,text,text)=010', 'private.admin_atualizar_cliente_manual(uuid,text,text,text)=010',
        'public.admin_vincular_cliente(uuid,uuid)=010', 'private.admin_vincular_cliente(uuid,uuid)=010',
        'public.admin_anonimizar_ficha_manual(uuid)=010', 'private.admin_anonimizar_ficha_manual(uuid)=010',
        'public.admin_substituir_faixas(date,date,jsonb)=010', 'private.admin_substituir_faixas(date,date,jsonb)=010',
        'private.validar_ficha_manual(text,text,text)=000'],
  'as funções e os envelopes: só authenticated executa (anon e service_role não); o validador interno não é de ninguém');
select is(
  (select array_agg(p.proname || '=' || p.prosecdef::text || '|' || coalesce(p.proconfig::text, '-') order by p.proname)
   from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname like 'admin\_%'),
  array['admin_alterar_status=false|{"search_path=\"\""}', 'admin_anonimizar_ficha_manual=false|{"search_path=\"\""}', 'admin_atualizar_cliente_manual=false|{"search_path=\"\""}',
        'admin_criar_agendamento=false|{"search_path=\"\""}', 'admin_moderar_feedback=false|{"search_path=\"\""}', 'admin_substituir_faixas=false|{"search_path=\"\""}', 'admin_vincular_cliente=false|{"search_path=\"\""}'],
  'os envelopes são SECURITY INVOKER com search_path vazio');
select is(
  (select array_agg(p.proname || '=' || p.prosecdef::text || '|' || coalesce(p.proconfig::text, '-') order by p.proname)
   from pg_proc p where p.pronamespace = 'private'::regnamespace and p.proname like 'admin\_%'),
  array['admin_alterar_status=true|{"search_path=\"\""}', 'admin_anonimizar_ficha_manual=true|{"search_path=\"\""}', 'admin_atualizar_cliente_manual=true|{"search_path=\"\""}',
        'admin_criar_agendamento=true|{"search_path=\"\""}', 'admin_moderar_feedback=true|{"search_path=\"\""}', 'admin_substituir_faixas=true|{"search_path=\"\""}', 'admin_vincular_cliente=true|{"search_path=\"\""}'],
  'as 4 funções de private são SECURITY DEFINER com search_path vazio');
select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p
   where p.pronamespace = 'private'::regnamespace and has_function_privilege('authenticated', p.oid, 'EXECUTE') and p.proname like 'admin\_%'),
  array['admin_alterar_status', 'admin_anonimizar_ficha_manual', 'admin_atualizar_cliente_manual', 'admin_criar_agendamento', 'admin_moderar_feedback',
        'admin_substituir_faixas', 'admin_vincular_cliente'],
  'authenticated executa as funções admin_* de private e nenhuma outra com esse prefixo');

-- ---------- admin_substituir_faixas ----------
-- p_faixas: [{"data":"AAAA-MM-DD","hora_inicio":"HH:MM","hora_fim":"HH:MM"}], todo data entre p_de e p_ate; tudo ou nada.
select set_config('teste.de', testes.proxima_data(0, 8)::text, true);
select testes.faixas(testes.proxima_data(0, 8), testes.proxima_data(0, 8) + 2, '09:00', '12:00');
-- vizinhas do trecho (véspera e dia seguinte ao fim) e uma passada: nenhuma pode mudar
select testes.faixas(testes.proxima_data(0, 8) - 1, testes.proxima_data(0, 8) - 1, '09:00', '12:00');
select testes.faixas(testes.proxima_data(0, 8) + 7, testes.proxima_data(0, 8) + 7, '09:00', '12:00');
select testes.faixas(pg_temp.passado(3), pg_temp.passado(3), '09:00', '12:00');
-- retrato de todas as faixas, com dias relativos ao início do trecho
create function pg_temp.faixas() returns text language sql volatile as $$
  select coalesce(string_agg((data - current_setting('teste.de')::date) || ' ' || to_char(hora_inicio, 'HH24:MI') || '-' || to_char(hora_fim, 'HH24:MI'),
                             ';' order by data, hora_inicio), '')
  from public.faixas_atendimento where data >= (now() at time zone 'America/Sao_Paulo')::date
$$;
-- elementos [dias depois do início, hora_inicio, hora_fim] viram o jsonb da função; o trecho é p_de..p_de+6
create function pg_temp.subst(p_elementos text[]) returns text language sql volatile as $$
  select pg_temp.erro(format('select public.admin_substituir_faixas(%L::date, %L::date, %L::jsonb)',
    current_setting('teste.de'), current_setting('teste.de')::date + 6,
    (select coalesce(jsonb_agg(jsonb_build_object('data', current_setting('teste.de')::date + split_part(e, ' ', 1)::int,
       'hora_inicio', split_part(e, ' ', 2), 'hora_fim', split_part(e, ' ', 3)) order by n), '[]'::jsonb)
     from unnest(p_elementos) with ordinality u(e, n))))
$$;
grant execute on function pg_temp.faixas(), pg_temp.subst(text[]) to public;
select set_config('teste.antes', pg_temp.faixas(), true);
select is(current_setting('teste.antes'), '-1 09:00-12:00;0 09:00-12:00;1 09:00-12:00;2 09:00-12:00;7 09:00-12:00', 'cenário das faixas');

select testes.como(pg_temp.uid('rachel@teste.local'), 'aal2');
select matches(pg_temp.subst(array['0 14:00 18:00', '3 09:00 12:00', '3 11:00 13:00']),
  '^23P01\|conflicting key value violates exclusion constraint "faixas_sem_sobreposicao"\|',
  'sobreposição no meio do lote: 23P01');
select is(pg_temp.faixas(), current_setting('teste.antes'), '... e nada foi apagado nem gravado');
select matches(pg_temp.subst(array['0 14:00 18:00', '3 12:00 09:00']), '^23514\|', 'faixa que termina antes de começar: 23514');
select matches(pg_temp.subst(array['0 14:00 18:00', '3 09:00:30 12:00']), '^23514\|', 'hora com segundos: 23514');
select matches(pg_temp.erro(format($q$select public.admin_substituir_faixas(%L::date, %L::date, jsonb_build_array(jsonb_build_object('data', %L, 'hora_fim', '12:00')))$q$,
  current_setting('teste.de'), current_setting('teste.de'), current_setting('teste.de'))), '^23502\|', 'elemento sem hora_inicio: 23502');
select is(pg_temp.subst(array['0 14:00 18:00', '7 14:00 18:00']),
  'P0001|FAIXA_FORA_DO_PERIODO|Há uma faixa fora do período escolhido.', 'data depois de p_ate');
select is(pg_temp.subst(array['-1 14:00 18:00']), 'P0001|FAIXA_FORA_DO_PERIODO|Há uma faixa fora do período escolhido.', 'data antes de p_de');
select is(pg_temp.erro(format($q$select public.admin_substituir_faixas(%L::date, %L::date, '[{"hora_inicio":"09:00","hora_fim":"10:00"}]')$q$,
  current_setting('teste.de'), current_setting('teste.de'))), 'P0001|FAIXA_FORA_DO_PERIODO|Há uma faixa fora do período escolhido.', 'elemento sem data');
select is(pg_temp.erro(format('select public.admin_substituir_faixas(%L::date, %L::date, %s)', pg_temp.passado(1), current_setting('teste.de'), v.f)),
  'P0001|FAIXA_PASSADA|Só dá para mexer em faixas de hoje em diante.', 'p_de antes de hoje é recusado (' || v.f || ')')
from (values ($v$'[]'$v$)) v(f);
select is(pg_temp.erro(format($q$select public.admin_substituir_faixas(%L::date, %L::date, %s)$q$, v.de, v.ate, v.f)),
  'P0001|PERIODO_INVALIDO|Escolha um período válido.', v.caso)
from (values
  (current_setting('teste.de')::date + 1, current_setting('teste.de')::date, $v$'[]'$v$, 'p_ate antes de p_de'),
  (null, current_setting('teste.de')::date, $v$'[]'$v$, 'p_de nulo'),
  (current_setting('teste.de')::date, null, $v$'[]'$v$, 'p_ate nulo')
) v(de, ate, f, caso);
select is(pg_temp.erro(format($q$select public.admin_substituir_faixas(%L::date, %L::date, %s)$q$,
  current_setting('teste.de'), current_setting('teste.de'), v.f)), 'P0001|FAIXAS_INVALIDAS|Lista de faixas inválida.', v.caso)
from (values ('null', 'p_faixas nulo não apaga o trecho'), ($v$'{}'$v$, 'p_faixas que não é array')) v(f, caso);
select is(pg_temp.faixas(), current_setting('teste.antes'), 'nenhuma recusa mexeu nas faixas');

select is(pg_temp.subst(array['0 14:00 18:00', '3 09:00 12:00', '3 12:00 13:00']), 'sem erro', 'substitui o trecho (faixas encostadas valem)');
select is(pg_temp.faixas(), '-1 09:00-12:00;0 14:00-18:00;3 09:00-12:00;3 12:00-13:00;7 09:00-12:00',
  'o trecho é trocado e as vizinhas ficam');
select is(pg_temp.subst(array[]::text[]), 'sem erro', 'lista vazia');
select is(pg_temp.faixas(), '-1 09:00-12:00;7 09:00-12:00', 'lista vazia apaga só o trecho');
select testes.voltar();
select is((select count(*) from public.faixas_atendimento where data = pg_temp.passado(3)), 1::bigint, 'a faixa passada continua');

select * from finish();
rollback;
