begin;
select plan(50);

-- ---------- Fixtures ----------
insert into public.categorias_servico (nome) values ('Esmaltação');
insert into public.servicos (id, slug, nome, nome_curto, duracao_min, preco_centavos, categoria_id, atualizado_em)
values ('5e000000-0000-0000-0000-000000000001', 'gel', 'Gel na unha', 'Gel', 60, 12000,
        (select id from public.categorias_servico limit 1), '2000-01-01 00:00+00');
insert into public.clientes (id, origem, nome)
values ('c1000000-0000-0000-0000-000000000001', 'manual', 'Maria Manual');

-- 60 min de atendimento + 15 min de intervalo, tudo copiado para o agendamento
create function pg_temp.agendar(
  p_id uuid, p_inicio timestamptz, p_status status_agendamento default 'confirmado',
  p_grupo uuid default null, p_substitui uuid default null, p_desconto int default 0
) returns void language sql as $$
  insert into public.agendamentos (id, grupo_id, substitui_id, cliente_id, servico_id, inicio, duracao_min,
                                   intervalo_min, status, origem, preco_centavos, desconto_centavos, prazo_cancelamento_horas)
  values (p_id, p_grupo, p_substitui, 'c1000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000001',
          p_inicio, 60, 15, p_status, 'manual', 12000, p_desconto, 48)
$$;

create temp table usuarias (quem text primary key, id uuid);

-- ---------- Estrutura ----------
select columns_are('public', 'configuracoes', array['id', 'intervalo_min', 'passo_min', 'antecedencia_min', 'dias_abertos',
  'prazo_cancelamento_horas', 'max_agendamentos_futuros', 'max_tentativas_cupom_hora', 'moderacao_previa_feedback',
  'versao_termos', 'versao_privacidade', 'atualizado_em'], 'configuracoes tem as colunas do dicionário');
select columns_are('public', 'categorias_servico', array['id', 'nome', 'ordem'], 'categorias_servico tem as colunas do dicionário');
select columns_are('public', 'servicos', array['id', 'slug', 'nome', 'nome_curto', 'descricao', 'duracao_min', 'mostrar_duracao', 'preco_centavos',
  'categoria_id', 'ordem', 'ativo', 'criado_em', 'atualizado_em'], 'servicos tem as colunas do dicionário');
select col_default_is('public', 'servicos', 'mostrar_duracao', 'true', 'mostrar_duracao nasce true');
select columns_are('public', 'faixas_atendimento', array['id', 'data', 'hora_inicio', 'hora_fim', 'criado_em'], 'faixas_atendimento tem as colunas do dicionário');
select columns_are('public', 'bloqueios', array['id', 'inicio', 'fim', 'motivo', 'criado_em', 'criado_por'], 'bloqueios tem as colunas do dicionário');
select columns_are('public', 'clientes', array['id', 'user_id', 'origem', 'nome', 'email', 'celular', 'criado_em', 'atualizado_em',
  'anonimizado_em'], 'clientes tem as colunas do dicionário');
select columns_are('public', 'consentimentos', array['id', 'cliente_id', 'tipo', 'concedido', 'versao_documento', 'registrado_em'],
  'consentimentos tem as colunas do dicionário');
select columns_are('public', 'agendamentos', array['id', 'grupo_id', 'substitui_id', 'cliente_id', 'servico_id', 'inicio', 'duracao_min',
  'intervalo_min', 'fim', 'fim_com_intervalo', 'status', 'origem', 'preco_centavos', 'desconto_centavos', 'valor_final_centavos',
  'prazo_cancelamento_horas', 'criado_por', 'criado_em', 'atualizado_em'], 'agendamentos tem as colunas do dicionário, sem as de cupom');
select columns_are('public', 'historico_status', array['id', 'agendamento_id', 'status_anterior', 'status_novo', 'alterado_por', 'motivo',
  'alterado_em'], 'historico_status tem as colunas do dicionário');

select is(
  (select array_agg(tablename::text order by tablename) from pg_tables where schemaname = 'public' and rowsecurity),
  array['agendamentos', 'bloqueios', 'categorias_servico', 'clientes', 'configuracoes', 'consentimentos', 'contato', 'faixas_atendimento',
        'feedbacks', 'historico_status', 'portfolio_itens', 'servicos'],
  'RLS ligada nas 12 tabelas de public');
select is((select count(*) from pg_policies where schemaname = 'public' and 'public' = any(roles)), 0::bigint,
  'nenhuma política vale para PUBLIC: cada uma nomeia anon ou authenticated (a matriz completa está em 060)');
select is(
  (select concat_ws('|', moderacao_previa_feedback::text, versao_termos, versao_privacidade, intervalo_min, passo_min) from public.configuracoes),
  'true|rascunho-2026-11-28|rascunho-2026-11-28|15|30',
  'a linha única de configuracoes já existe');
select throws_ok($$insert into public.configuracoes (id) values (false)$$, '23514', null, 'configuracoes só aceita id = true');

-- ---------- Privilégios padrão ----------
select is(has_table_privilege('anon', 'public.agendamentos', 'SELECT'), false, 'anon não lê agendamentos');
select is(has_table_privilege('anon', 'public.agendamentos', 'INSERT'), false, 'anon não insere em agendamentos');
select is(has_table_privilege('authenticated', 'public.agendamentos', 'UPDATE'), false, 'authenticated não altera agendamentos');
select is(has_table_privilege('authenticated', 'public.agendamentos', 'INSERT'), false, 'authenticated não insere em agendamentos sem grant');
select is(has_table_privilege('service_role', 'public.agendamentos', 'SELECT'), true, 'service_role lê agendamentos');

-- ---------- Agenda ----------
select pg_temp.agendar('a0000000-0000-0000-0000-000000000001', '2030-01-07 12:00+00');
select is((select grupo_id from public.agendamentos where id = 'a0000000-0000-0000-0000-000000000001'),
  'a0000000-0000-0000-0000-000000000001'::uuid, 'grupo_id padrão é o próprio id');
select is((select fim from public.agendamentos where id = 'a0000000-0000-0000-0000-000000000001'),
  '2030-01-07 13:00+00'::timestamptz, 'fim = início + duração');
select is((select fim_com_intervalo from public.agendamentos where id = 'a0000000-0000-0000-0000-000000000001'),
  '2030-01-07 13:15+00'::timestamptz, 'fim_com_intervalo = fim + intervalo');

select is(
  (select concat_ws('|', status_anterior, status_novo) from public.historico_status where agendamento_id = 'a0000000-0000-0000-0000-000000000001'),
  'confirmado', 'criar o agendamento grava a primeira linha do histórico (status anterior nulo)');

select throws_ok($$select pg_temp.agendar('a0000000-0000-0000-0000-000000000002', '2030-01-07 12:30+00')$$, '23P01', null,
  'agendamento confirmado sobreposto a outro grupo é barrado');
select lives_ok($$select pg_temp.agendar('a0000000-0000-0000-0000-000000000003', '2030-01-07 10:45+00')$$,
  'encostar no fim do intervalo de 15 min do outro atendimento é permitido');
select lives_ok($$select pg_temp.agendar('a0000000-0000-0000-0000-000000000004', '2030-01-07 12:30+00', 'reagendamento_pendente',
  'a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001')$$,
  'o reagendamento pendente do mesmo grupo pode sobrepor o original');
select throws_ok($$select pg_temp.agendar('a0000000-0000-0000-0000-000000000005', '2030-01-09 12:00+00', 'confirmado',
  'a0000000-0000-0000-0000-000000000001')$$, '23505', null, 'dois confirmados no mesmo grupo são barrados');
select throws_ok($$select pg_temp.agendar('a0000000-0000-0000-0000-000000000006', '2030-01-10 12:00+00', 'reagendamento_pendente')$$,
  '23514', null, 'reagendamento pendente exige o agendamento original');
select throws_ok($$select pg_temp.agendar('a0000000-0000-0000-0000-000000000007', '2030-01-11 12:00+00', 'confirmado', null, null, 12001)$$,
  '23514', null, 'desconto maior que o preço é barrado (valor final negativo)');

-- ---------- Faixas de atendimento ----------
select testes.faixas(testes.proxima_data(1, 1), testes.proxima_data(1, 1), '08:00', '12:00');
select throws_ok($$select testes.faixas(testes.proxima_data(1, 1), testes.proxima_data(1, 1), '11:00', '13:00')$$, '23P01', null,
  'duas faixas sobrepostas no mesmo dia são barradas');
select lives_ok($$select testes.faixas(testes.proxima_data(1, 2), testes.proxima_data(1, 2), '08:00', '12:00')$$,
  'o mesmo horário em outro dia é permitido');

-- ---------- Celular ----------
select throws_ok($$insert into public.clientes (origem, nome, celular) values ('manual', 'Teste Nove', '119876543')$$, '23514', null,
  'celular com 9 dígitos é barrado');
select throws_ok($$insert into public.clientes (origem, nome, celular) values ('manual', 'Teste Mais', '+5511987654321')$$, '23514', null,
  'celular com +55 é barrado');

-- ---------- Cadastro automático ----------
insert into usuarias select 'maria', testes.criar_usuaria('maria@exemplo.test', 'Maria Silva', '(11) 98765-4321');
select is((select count(*) from public.clientes where user_id = (select id from usuarias where quem = 'maria') and origem = 'cadastro'),
  1::bigint, 'criar a usuária gera uma ficha de cliente com origem cadastro');
select is((select concat_ws('|', nome, celular, email) from public.clientes where user_id = (select id from usuarias where quem = 'maria')),
  'Maria Silva|11987654321|maria@exemplo.test', 'nome e celular saneados e e-mail confirmado copiados');
select is(
  (select array_agg(tipo::text || '@' || versao_documento order by tipo::text) from public.consentimentos
    where cliente_id = (select id from public.clientes where user_id = (select id from usuarias where quem = 'maria')) and concedido),
  array['politica_privacidade@rascunho-2026-11-28', 'termos_uso@rascunho-2026-11-28'],
  'aceite_termos grava termos e privacidade com a versão vigente');

insert into usuarias select 'promo', testes.criar_usuaria('promo@exemplo.test', null, null, true, true,
  '{"nome":"Ana Promo","aceite_promocoes":true}'::jsonb);
select is(
  (select array_agg(tipo::text || ':' || concedido order by tipo::text) from public.consentimentos
    where cliente_id = (select id from public.clientes where user_id = (select id from usuarias where quem = 'promo'))),
  array['promocoes_email:true'], 'aceite_promocoes grava só o consentimento de promoções');

select lives_ok($$insert into usuarias select 'hostil', testes.criar_usuaria('hostil@exemplo.test', null, null, true, true,
  '{"nome":"A","celular":"123","admin":true,"role":"service_role","aceite_termos":true}'::jsonb)$$,
  'metadados hostis não derrubam o cadastro');
select is((select count(*) from public.clientes where user_id = (select id from usuarias where quem = 'hostil')
  and nome is null and celular is null and origem = 'cadastro'), 1::bigint,
  'nome curto e celular inválido viram nulos, a ficha existe');
select is((select count(*) from private.admins), 0::bigint, 'metadados nunca criam admin');

insert into usuarias select 'longo', testes.criar_usuaria('longo@exemplo.test', repeat('a', 100), '5511987654321');
select is((select char_length(nome) || '|' || celular from public.clientes where user_id = (select id from usuarias where quem = 'longo')),
  '80|11987654321', 'nome cortado em 80 caracteres e +55 retirado do celular');

insert into auth.users (instance_id, id, aud, role, email, is_anonymous, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', 'a9000000-0000-0000-0000-000000000001', 'authenticated', 'authenticated', null, true,
        '{"nome":"Anônima"}'::jsonb, now(), now());
select is((select count(*) from public.clientes where user_id = 'a9000000-0000-0000-0000-000000000001'), 0::bigint,
  'login anônimo não gera ficha de cliente');

-- e-mail só chega à ficha depois de confirmado
insert into usuarias select 'pendente', testes.criar_usuaria('pendente@exemplo.test', 'Paula Pendente', '11911112222', true, false);
select is((select email from public.clientes where user_id = (select id from usuarias where quem = 'pendente')), null::text,
  'e-mail não confirmado não vai para a ficha');
update auth.users set email_confirmed_at = now() where id = (select id from usuarias where quem = 'pendente');
select is((select email from public.clientes where user_id = (select id from usuarias where quem = 'pendente')), 'pendente@exemplo.test',
  'e-mail confirmado é copiado para a ficha');

-- apagar a conta anonimiza a ficha
create temp table ficha_apagada as select id from public.clientes where user_id = (select id from usuarias where quem = 'maria');
-- um futuro e um passado da Maria: apagar a conta cancela o futuro e não mexe no passado
insert into public.agendamentos (id, cliente_id, servico_id, inicio, duracao_min, intervalo_min, status, origem,
                                 preco_centavos, prazo_cancelamento_horas) values
  ('a0000000-0000-0000-0000-0000000000f1', (select id from ficha_apagada), '5e000000-0000-0000-0000-000000000001',
   '2030-02-04 12:00+00', 60, 15, 'confirmado', 'site', 12000, 48),
  ('a0000000-0000-0000-0000-0000000000f2', (select id from ficha_apagada), '5e000000-0000-0000-0000-000000000001',
   '2020-02-03 12:00+00', 60, 15, 'concluido', 'site', 12000, 48);
delete from auth.users where id = (select id from usuarias where quem = 'maria');
select is((select nome is null and email is null and celular is null and user_id is null and anonimizado_em is not null
  from public.clientes where id = (select id from ficha_apagada)), true,
  'apagar a conta anonimiza a ficha (FK set null)');
select is((select status::text from public.agendamentos where id = 'a0000000-0000-0000-0000-0000000000f1'), 'cancelado',
  'apagar a conta cancela o agendamento futuro da ficha');
select is((select concat_ws('|', status_anterior, status_novo, motivo) from public.historico_status
  where agendamento_id = 'a0000000-0000-0000-0000-0000000000f1' and status_anterior is not null),
  'confirmado|cancelado|conta excluída', 'o cancelamento por conta apagada grava o motivo no histórico');
select is((select concat_ws('|', status::text, (atualizado_em = criado_em)::text) from public.agendamentos
  where id = 'a0000000-0000-0000-0000-0000000000f2'), 'concluido|true',
  'o agendamento passado da conta apagada fica intacto');

-- ---------- Histórico e atualizado_em ----------
set local app.motivo_status = 'Cliente desistiu';
update public.agendamentos set status = 'cancelado' where id = 'a0000000-0000-0000-0000-000000000001';
select is(
  (select concat_ws('|', status_anterior, status_novo, motivo) from public.historico_status
    where agendamento_id = 'a0000000-0000-0000-0000-000000000001' and status_anterior is not null),
  'confirmado|cancelado|Cliente desistiu', 'mudar o status grava o histórico com o motivo de app.motivo_status');

update public.servicos set nome = 'Gel renovado' where id = '5e000000-0000-0000-0000-000000000001';
-- o fixture grava atualizado_em = 2000-01-01; só o gatilho leva o valor para o now() da transação
select is((select atualizado_em = now() from public.servicos where id = '5e000000-0000-0000-0000-000000000001'), true,
  'atualizado_em é carimbado a cada update');

select * from finish();
rollback;
