begin;
select plan(39);

-- Nenhuma data é fixa: tudo parte de testes.proxima_data (data local de São Paulo), então vale em qualquer dia e nos dois fusos.

-- ---------- Fixtures ----------
insert into public.categorias_servico (nome) values ('Esmaltação');
insert into public.servicos (id, slug, nome, nome_curto, duracao_min, preco_centavos, categoria_id, ativo) values
  ('5e000000-0000-0000-0000-000000000001', 'gel', 'Gel na unha', 'Gel', 60, 12000, (select id from public.categorias_servico limit 1), true),
  ('5e000000-0000-0000-0000-000000000004', 'inativo', 'Serviço inativo', 'Inativo', 30, 5000, (select id from public.categorias_servico limit 1), false);
-- todos os dias, 09:00 às 18:00: assim qualquer data de teste tem horário
select testes.faixas(private.hoje(), private.hoje() + 90, '09:00', '18:00');

select testes.criar_usuaria('ana@teste.local', 'Ana Teste', '11987654321');
select testes.criar_usuaria('bia@teste.local', 'Bia Teste', '11987654322');
select testes.criar_usuaria('incompleta@teste.local', 'Inc Teste', null);
select testes.criar_usuaria('semficha@teste.local', 'Sem Ficha', '11987654323');
select testes.criar_usuaria('naoconf@teste.local', 'Nao Conf', '11987654324', true, false);
select testes.criar_usuaria('semaceite@teste.local', 'Sem Aceite', '11987654325', false);
select testes.criar_usuaria('banida@teste.local', 'Banida Teste', '11987654327');
delete from public.clientes where user_id = (select id from auth.users where email = 'semficha@teste.local');

create function pg_temp.uid(p_email text) returns uuid language sql stable as $$
  select id from auth.users where email = p_email
$$;

-- devolve 'SQLSTATE|mensagem|detalhe' (ou 'sem erro'), para conferir message e detail exatos
create function pg_temp.erro(p_servico uuid, p_data date, p_hora time) returns text language plpgsql as $$
declare
  v_estado text; v_msg text; v_det text;
begin
  perform public.criar_agendamento(p_servico, p_data, p_hora);
  return 'sem erro';
exception when others then
  get stacked diagnostics v_estado = returned_sqlstate, v_msg = message_text, v_det = pg_exception_detail;
  return v_estado || '|' || v_msg || '|' || coalesce(v_det, '');
end $$;
-- funções de pg_temp só rodam para outro papel com GRANT explícito
grant execute on function pg_temp.erro(uuid, date, time) to public;

-- ---------- Erros, na ordem dos passos ----------
-- (1) sessão autenticada
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:00'),
  'P0001|NAO_AUTENTICADA|Entre com o código enviado ao seu e-mail para agendar.',
  'NAO_AUTENTICADA: JWT authenticated sem sub');
select testes.voltar();

select set_config('request.jwt.claims',
  json_build_object('sub', pg_temp.uid('ana@teste.local'), 'role', 'authenticated', 'is_anonymous', true)::text, true);
set local role authenticated;
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:00'),
  'P0001|NAO_AUTENTICADA|Entre com o código enviado ao seu e-mail para agendar.',
  'NAO_AUTENTICADA: sessão anônima, mesmo com sub');
select testes.voltar();

-- conta banida no painel do Auth, ainda não anonimizada, com ficha completa e aceite: o JWT vivo não agenda
update auth.users set banned_until = now() + interval '1 day' where email = 'banida@teste.local';
select testes.como(pg_temp.uid('banida@teste.local'));
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:00'),
  'P0001|NAO_AUTENTICADA|Entre com o código enviado ao seu e-mail para agendar.',
  'NAO_AUTENTICADA: conta banida (banned_until no futuro)');
select testes.voltar();
select is((select count(*) from public.agendamentos
  where cliente_id = (select id from public.clientes where user_id = pg_temp.uid('banida@teste.local'))),
  0::bigint, 'a conta banida não ganha agendamento');

-- (2) ficha completa
select testes.como(pg_temp.uid('incompleta@teste.local'));
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:00'),
  'P0001|DADOS_INCOMPLETOS|Informe nome e celular com DDD para agendar.',
  'DADOS_INCOMPLETOS: ficha sem celular');
select testes.voltar();
select testes.como(pg_temp.uid('semficha@teste.local'));
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:00'),
  'P0001|DADOS_INCOMPLETOS|Informe nome e celular com DDD para agendar.',
  'DADOS_INCOMPLETOS: conta sem ficha');
select testes.voltar();

-- (3) e-mail confirmado
select testes.como(pg_temp.uid('naoconf@teste.local'));
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:00'),
  'P0001|EMAIL_NAO_CONFIRMADO|Confirme seu e-mail com o código que enviamos.',
  'EMAIL_NAO_CONFIRMADO');
select testes.voltar();

-- (4) aceite das versões vigentes
select testes.como(pg_temp.uid('semaceite@teste.local'));
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:00'),
  'P0001|ACEITE_PENDENTE|Aceite os termos de uso e a política de privacidade para continuar.',
  'ACEITE_PENDENTE: nunca aceitou');
select testes.voltar();

update public.configuracoes set versao_termos = 'v2-novo';
select testes.como(pg_temp.uid('ana@teste.local'));
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:00'),
  'P0001|ACEITE_PENDENTE|Aceite os termos de uso e a política de privacidade para continuar.',
  'ACEITE_PENDENTE: aceitou uma versão antiga dos termos');
select testes.voltar();
update public.configuracoes set versao_termos = versao_privacidade;

update public.configuracoes set versao_privacidade = 'v2-novo';
select testes.como(pg_temp.uid('ana@teste.local'));
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:00'),
  'P0001|ACEITE_PENDENTE|Aceite os termos de uso e a política de privacidade para continuar.',
  'ACEITE_PENDENTE: aceitou uma versão antiga da política de privacidade');
select testes.voltar();
update public.configuracoes set versao_privacidade = versao_termos;

-- (5) serviço ativo
select testes.como(pg_temp.uid('ana@teste.local'));
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000004', testes.proxima_data(2, 1), '10:00'),
  'P0001|SERVICO_INDISPONIVEL|Esse serviço não está disponível. Escolha outro.',
  'SERVICO_INDISPONIVEL: serviço inativo');
select is(pg_temp.erro('5e000000-0000-0000-0000-0000000000ff', testes.proxima_data(2, 1), '10:00'),
  'P0001|SERVICO_INDISPONIVEL|Esse serviço não está disponível. Escolha outro.',
  'SERVICO_INDISPONIVEL: serviço que não existe');

-- (7) horário em slots_livres (o limite do passo 6 vem depois, com agendamentos reais)
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:00:30'),
  'P0001|HORARIO_INDISPONIVEL|Esse horário acabou de ser reservado. Escolha outro abaixo.',
  'HORARIO_INDISPONIVEL: hora com segundos');
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:15'),
  'P0001|HORARIO_INDISPONIVEL|Esse horário acabou de ser reservado. Escolha outro abaixo.',
  'HORARIO_INDISPONIVEL: hora fora da grade de 30 min');
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '08:00'),
  'P0001|HORARIO_INDISPONIVEL|Esse horário acabou de ser reservado. Escolha outro abaixo.',
  'HORARIO_INDISPONIVEL: hora fora da faixa');
-- dias_abertos = 30 dias corridos contando hoje: hoje + 30 já está fora
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', (now() at time zone 'America/Sao_Paulo')::date + 30, '10:00'),
  'P0001|HORARIO_INDISPONIVEL|Esse horário acabou de ser reservado. Escolha outro abaixo.',
  'HORARIO_INDISPONIVEL: data além do horizonte');
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', (now() at time zone 'America/Sao_Paulo')::date - 1, '10:00'),
  'P0001|HORARIO_INDISPONIVEL|Esse horário acabou de ser reservado. Escolha outro abaixo.',
  'HORARIO_INDISPONIVEL: data no passado');
select testes.voltar();

-- ---------- Sucesso ----------
select testes.como(pg_temp.uid('ana@teste.local'));
select is(
  (select a.status::text || '/' || a.origem::text || '/' || a.preco_centavos || '/' || a.prazo_cancelamento_horas
   from public.criar_agendamento('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:00') a),
  'confirmado/site/12000/48',
  'cria o agendamento confirmado, origem site, com o preço do serviço e o prazo de 48 h');
select testes.voltar();

select is(
  (select a.inicio = (testes.proxima_data(2, 1) + time '10:00') at time zone 'America/Sao_Paulo'
      and a.duracao_min = 60 and a.intervalo_min = 15 and a.criado_por = pg_temp.uid('ana@teste.local')
      and a.cliente_id = (select id from public.clientes where user_id = pg_temp.uid('ana@teste.local'))
      and a.grupo_id = a.id
   from public.agendamentos a),
  true,
  'o instante é a hora local de São Paulo; copia duração e intervalo; guarda quem criou e a ficha de quem chamou');

update public.servicos set preco_centavos = 15000 where id = '5e000000-0000-0000-0000-000000000001';
select is((select preco_centavos from public.agendamentos), 12000,
  'mudar o preço do serviço depois não muda o agendamento já feito');

select testes.como(pg_temp.uid('bia@teste.local'));
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:00'),
  'P0001|HORARIO_INDISPONIVEL|Esse horário acabou de ser reservado. Escolha outro abaixo.',
  'HORARIO_INDISPONIVEL: outra pessoa já ficou com o horário');
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:30'),
  'P0001|HORARIO_INDISPONIVEL|Esse horário acabou de ser reservado. Escolha outro abaixo.',
  'HORARIO_INDISPONIVEL: horário que sobrepõe a reserva de outra pessoa');
select testes.voltar();

-- o preço que a cliente viu é conferido (a API manda o parâmetro pelo nome)
select testes.como(pg_temp.uid('bia@teste.local'));
select throws_ok(
  $$select public.criar_agendamento('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '14:00', p_preco_centavos => 12000)$$,
  'P0001', 'PRECO_ALTERADO', 'PRECO_ALTERADO: a cliente viu o preço antigo');
select is((select count(*) from public.meus_agendamentos), 0::bigint, 'com o preço antigo nada é gravado');
select is(
  (select a.preco_centavos from public.criar_agendamento('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '14:00',
                                                         p_preco_centavos => 15000) a),
  15000, 'com o preço atual o agendamento nasce com ele');
select testes.voltar();

-- horário liberado por cancelamento volta a ser reservável (e o preço novo vale para o novo agendamento)
update public.agendamentos set status = 'cancelado';
select testes.como(pg_temp.uid('bia@teste.local'));
select is(
  (select a.status::text || '/' || a.preco_centavos
   from public.criar_agendamento('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), '10:00') a),
  'confirmado/15000',
  'um agendamento cancelado libera o horário (e o preço novo vale para o novo agendamento)');
select testes.voltar();

-- ---------- Limite de futuros (passo 6) ----------
update public.configuracoes set max_agendamentos_futuros = 2;
select testes.como(pg_temp.uid('ana@teste.local'));
select lives_ok($$select public.criar_agendamento('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1) + 1, '10:00')$$,
  'a ficha ainda abaixo do limite agenda (o cancelado não conta)');
select lives_ok($$select public.criar_agendamento('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1) + 2, '10:00')$$,
  'a ficha agenda até o limite');
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1) + 3, '10:00'),
  'P0001|LIMITE_AGENDAMENTOS|Você já tem 2 horários marcados. Fale com a Rachel para marcar mais.',
  'LIMITE_AGENDAMENTOS: com o N da configuração no detalhe');
select testes.voltar();

-- a ordem dos passos: o limite vem antes de o horário ser olhado
select testes.como(pg_temp.uid('ana@teste.local'));
select is(pg_temp.erro('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1) + 3, '10:15'),
  'P0001|LIMITE_AGENDAMENTOS|Você já tem 2 horários marcados. Fale com a Rachel para marcar mais.',
  'a ordem dos passos vale: limite antes de horário');
select testes.voltar();

-- ---------- grupo_id fixo (item carregado) ----------
update public.agendamentos set grupo_id = (select grupo_id from public.agendamentos where cliente_id =
  (select id from public.clientes where user_id = pg_temp.uid('ana@teste.local')) limit 1)
 where cliente_id = (select id from public.clientes where user_id = pg_temp.uid('bia@teste.local'));
select is((select count(*) from public.agendamentos where grupo_id <> id), 0::bigint,
  'update não muda o grupo_id: ele fica igual ao id do agendamento');

-- ---------- Privilégios ----------
select testes.como_anon();
select throws_ok($$select public.criar_agendamento('5e000000-0000-0000-0000-000000000001', current_date, '10:00')$$,
  '42501', 'permission denied for function criar_agendamento', 'anon chamando criar_agendamento recebe 42501');
select throws_ok($$select private.criar_agendamento('5e000000-0000-0000-0000-000000000001', current_date, '10:00')$$,
  '42501', 'permission denied for function criar_agendamento', 'anon chamando private.criar_agendamento recebe 42501');
select throws_ok($$select private.meu_cliente_id()$$,
  '42501', 'permission denied for function meu_cliente_id', 'anon não executa meu_cliente_id');
select lives_ok($$select testes.voltar()$$, 'o helper testes.voltar() roda como anon');

select testes.como(pg_temp.uid('ana@teste.local'));
select set_config('teste.cliente', private.meu_cliente_id()::text, true);
select lives_ok($$select testes.voltar()$$, 'o helper testes.voltar() roda como authenticated');
select is(current_setting('teste.cliente'), (select id::text from public.clientes where user_id = pg_temp.uid('ana@teste.local')),
  'meu_cliente_id devolve a ficha de quem chama');

select is(
  array[has_function_privilege('anon', 'public.criar_agendamento(uuid,date,time,int)', 'EXECUTE'),
        has_function_privilege('authenticated', 'public.criar_agendamento(uuid,date,time,int)', 'EXECUTE'),
        has_function_privilege('anon', 'private.criar_agendamento(uuid,date,time,int)', 'EXECUTE'),
        has_function_privilege('authenticated', 'private.criar_agendamento(uuid,date,time,int)', 'EXECUTE'),
        has_function_privilege('anon', 'private.meu_cliente_id()', 'EXECUTE'),
        has_function_privilege('authenticated', 'private.meu_cliente_id()', 'EXECUTE')],
  array[false, true, false, true, false, true],
  'só authenticated executa criar_agendamento (envelope e função) e meu_cliente_id');

select is(
  (select prosecdef from pg_proc where oid = 'public.criar_agendamento(uuid,date,time,int)'::regprocedure), false,
  'o envelope público é SECURITY INVOKER');

select * from finish();
rollback;
