begin;
select plan(90);

-- Nenhuma data é fixa: os agendamentos partem de now() e valem em qualquer dia e nos dois fusos.

-- ---------- Fixtures ----------
insert into public.categorias_servico (nome) values ('Esmaltação');
insert into public.servicos (id, slug, nome, nome_curto, duracao_min, preco_centavos, categoria_id) values
  ('5e000000-0000-0000-0000-000000000001', 'gel', 'Gel na unha', 'Gel', 60, 12000, (select id from public.categorias_servico limit 1));

select testes.criar_usuaria('ana@teste.local', 'Ana Teste', '11987654321');
select testes.criar_usuaria('bia@teste.local', 'Bia Teste', '11987654322');
select testes.criar_usuaria('semaceite@teste.local', 'Sem Aceite', '11987654325', false);
select testes.criar_usuaria('semficha@teste.local', 'Sem Ficha', '11987654323');
select testes.criar_usuaria('semficha2@teste.local', 'Sem Ficha Dois', '11987654326');
select testes.criar_usuaria('naoconf@teste.local', 'Nao Conf', '11987654324', true, false);
-- o cadastro automático engole falhas e pode deixar a conta sem ficha: simula isso
delete from public.clientes where user_id in (select id from auth.users where email in
  ('semficha@teste.local', 'semficha2@teste.local', 'naoconf@teste.local'));

create function pg_temp.uid(p_email text) returns uuid language sql stable as $$
  select id from auth.users where email = p_email
$$;
grant execute on function pg_temp.uid(text) to public;

-- fichas guardadas antes de anonimizar (depois, user_id fica nulo)
create temp table fichas as
  select split_part(u.email, '@', 1) as quem, c.id from public.clientes c join auth.users u on u.id = c.user_id;

-- 60 min + 15 min de intervalo, tudo copiado para o agendamento
create function pg_temp.agendar(
  p_id uuid, p_quem text, p_inicio timestamptz, p_status status_agendamento default 'confirmado',
  p_desconto int default 0, p_grupo uuid default null, p_substitui uuid default null
) returns void language sql as $$
  insert into public.agendamentos (id, grupo_id, substitui_id, cliente_id, servico_id, inicio, duracao_min,
                                   intervalo_min, status, origem, preco_centavos, desconto_centavos, prazo_cancelamento_horas)
  values (p_id, p_grupo, p_substitui, (select id from pg_temp.fichas where quem = p_quem),
          '5e000000-0000-0000-0000-000000000001', p_inicio, 60, 15, p_status, 'site', 12000, p_desconto, 48)
$$;

-- Ana: 3 futuros ativos (um deles pendente de reagendamento), 1 futuro já cancelado, 2 passados
select pg_temp.agendar('a0000000-0000-0000-0000-000000000001', 'ana', now() + interval '3 days');
select pg_temp.agendar('a0000000-0000-0000-0000-000000000002', 'ana', now() + interval '6 days');
select pg_temp.agendar('a0000000-0000-0000-0000-000000000003', 'ana', now() + interval '7 days', 'reagendamento_pendente',
  0, 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000002');
select pg_temp.agendar('a0000000-0000-0000-0000-000000000004', 'ana', now() - interval '10 days', 'concluido', 2000);
select pg_temp.agendar('a0000000-0000-0000-0000-000000000005', 'ana', now() - interval '2 days');
select pg_temp.agendar('a0000000-0000-0000-0000-000000000006', 'ana', now() + interval '9 days', 'cancelado');
-- Bia: 1 futuro e 1 passado
select pg_temp.agendar('b0000000-0000-0000-0000-000000000001', 'bia', now() + interval '4 days');
select pg_temp.agendar('b0000000-0000-0000-0000-000000000002', 'bia', now() - interval '5 days', 'concluido');

-- 'SQLSTATE|mensagem|detalhe' de um comando (ou 'sem erro'): confere message e detail exatos e falha se nada for lançado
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
grant execute on function pg_temp.erro(text) to public;

-- ---------- Sessão obrigatória ----------
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
set local role authenticated;
select is(pg_temp.erro($q$select public.atualizar_meus_dados('Ana Teste', '11987654321')$q$),
  'P0001|NAO_AUTENTICADA|Entre com o código enviado ao seu e-mail para continuar.', 'atualizar_meus_dados: JWT sem sub dá NAO_AUTENTICADA');
select is(pg_temp.erro($q$select public.aceitar_termos_vigentes()$q$),
  'P0001|NAO_AUTENTICADA|Entre com o código enviado ao seu e-mail para continuar.', 'aceitar_termos_vigentes: JWT sem sub dá NAO_AUTENTICADA');
select is(pg_temp.erro($q$select public.definir_consentimento_promocoes(true)$q$),
  'P0001|NAO_AUTENTICADA|Entre com o código enviado ao seu e-mail para continuar.', 'definir_consentimento_promocoes: JWT sem sub dá NAO_AUTENTICADA');
select is(pg_temp.erro($q$select public.exportar_meus_dados()$q$),
  'P0001|NAO_AUTENTICADA|Entre com o código enviado ao seu e-mail para continuar.', 'exportar_meus_dados: JWT sem sub dá NAO_AUTENTICADA');
select testes.voltar();

select set_config('request.jwt.claims',
  json_build_object('sub', pg_temp.uid('ana@teste.local'), 'role', 'authenticated', 'is_anonymous', true)::text, true);
set local role authenticated;
select is(pg_temp.erro($q$select public.atualizar_meus_dados('Ana Teste', '11987654321')$q$),
  'P0001|NAO_AUTENTICADA|Entre com o código enviado ao seu e-mail para continuar.', 'atualizar_meus_dados: sessão anônima dá NAO_AUTENTICADA');
select testes.voltar();

-- ---------- Consentimento de promoções ----------
select testes.como(pg_temp.uid('ana@teste.local'));
select is(
  (select concat_ws('/', c.tipo, c.concedido::text, coalesce(c.versao_documento, 'sem versão')) from public.definir_consentimento_promocoes(true) c),
  'promocoes_email/true/sem versão', 'definir_consentimento_promocoes(true) devolve a linha nova, sem versão de documento');
select lives_ok($$select public.definir_consentimento_promocoes(false)$$, 'revogar também funciona');
select testes.voltar();

select is(
  (select array_agg(concedido order by id) from public.consentimentos
   where tipo = 'promocoes_email' and cliente_id = (select id from pg_temp.fichas where quem = 'ana')),
  array[true, false], 'ficam 2 linhas no histórico (conceder e revogar): nada é atualizado nem apagado');
select is(
  (select concedido from public.consentimentos where tipo = 'promocoes_email'
     and cliente_id = (select id from pg_temp.fichas where quem = 'ana') order by registrado_em desc, id desc limit 1),
  false, 'a linha mais recente é a que vale');

select testes.como(pg_temp.uid('ana@teste.local'));
select throws_ok($$update public.consentimentos set concedido = true$$, '42501',
  'permission denied for table consentimentos', 'authenticated não atualiza consentimentos direto');
select throws_ok($$delete from public.consentimentos$$, '42501',
  'permission denied for table consentimentos', 'authenticated não apaga consentimentos direto');
select throws_ok($$insert into public.consentimentos (cliente_id, tipo, concedido) values (gen_random_uuid(), 'promocoes_email', true)$$,
  '42501', 'permission denied for table consentimentos', 'authenticated não insere em consentimentos direto');
select testes.voltar();

-- ---------- atualizar_meus_dados ----------
select testes.como(pg_temp.uid('ana@teste.local'));
select is(pg_temp.erro($q$select public.atualizar_meus_dados('Ana Teste', '123')$q$),
  'P0001|CELULAR_INVALIDO|Digite o celular com DDD, por exemplo 11 91234-5678.', 'CELULAR_INVALIDO: poucos dígitos');
select is(pg_temp.erro($q$select public.atualizar_meus_dados('Ana Teste', '912345678')$q$),
  'P0001|CELULAR_INVALIDO|Digite o celular com DDD, por exemplo 11 91234-5678.', 'CELULAR_INVALIDO: sem DDD');
select is(pg_temp.erro($q$select public.atualizar_meus_dados('Ana Teste', '(00) 91234-5678')$q$),
  'P0001|CELULAR_INVALIDO|Digite o celular com DDD, por exemplo 11 91234-5678.', 'CELULAR_INVALIDO: DDD começando em 0');
select is(pg_temp.erro($q$select public.atualizar_meus_dados('Ana Teste', null)$q$),
  'P0001|CELULAR_INVALIDO|Digite o celular com DDD, por exemplo 11 91234-5678.', 'CELULAR_INVALIDO: celular nulo');
select is(pg_temp.erro($q$select public.atualizar_meus_dados('A', '11912345678')$q$),
  'P0001|NOME_INVALIDO|Informe seu nome, com pelo menos 2 letras.', 'NOME_INVALIDO: uma letra');
select is(pg_temp.erro($q$select public.atualizar_meus_dados('   ', '11912345678')$q$),
  'P0001|NOME_INVALIDO|Informe seu nome, com pelo menos 2 letras.', 'NOME_INVALIDO: só espaços');
select is(pg_temp.erro($q$select public.atualizar_meus_dados(null, '11912345678')$q$),
  'P0001|NOME_INVALIDO|Informe seu nome, com pelo menos 2 letras.', 'NOME_INVALIDO: nome nulo');
select is(pg_temp.erro(format('select public.atualizar_meus_dados(%L, %L)', repeat('a', 81), '11912345678')),
  'P0001|NOME_INVALIDO|Informe seu nome, com pelo menos 2 letras.', 'NOME_INVALIDO: 81 letras');
select testes.voltar();

select is(
  (select concat_ws('|', nome, celular, email) from public.clientes where id = (select id from pg_temp.fichas where quem = 'ana')),
  'Ana Teste|11987654321|ana@teste.local', 'dados inválidos não mudam a ficha');

select testes.como(pg_temp.uid('ana@teste.local'));
select is((select char_length(c.nome) from public.atualizar_meus_dados(repeat('a', 80), '11912345678') c),
  80, 'aceita nome de 80 letras');
select is((select c.celular from public.atualizar_meus_dados('Ana Maria', '55 11 3123-4567') c),
  '1131234567', 'aceita fixo (10 dígitos) com +55');
select is((select c.celular from public.atualizar_meus_dados('Ana Souza', '55 99999-9999') c),
  '55999999999', 'DDD 55 com 11 dígitos não é confundido com +55: nada é cortado');
select is((select c.celular from public.atualizar_meus_dados('Ana Souza', '+55 55 99999-9999') c),
  '55999999999', '+55 com DDD 55 (13 dígitos): corta só o +55');
select is(
  (select concat_ws('|', c.nome, c.celular, c.email) from public.atualizar_meus_dados('  Ana Maria  ', '+55 (11) 91234-5678') c),
  'Ana Maria|11912345678|ana@teste.local', 'apara o nome, tira o +55 e a máscara do celular e não mexe no e-mail');
select testes.voltar();

select is((select concat_ws('|', nome, celular) from public.clientes where id = (select id from pg_temp.fichas where quem = 'bia')),
  'Bia Teste|11987654322', 'a ficha de outra cliente não muda');

-- item carregado: conta sem ficha ganha a ficha ao atualizar os dados
select is((select count(*) from public.clientes where user_id = pg_temp.uid('semficha@teste.local')), 0::bigint,
  'fixture: a conta semficha começa sem ficha');
select testes.como(pg_temp.uid('semficha@teste.local'));
select is(pg_temp.erro($q$select public.atualizar_meus_dados('Sem Ficha', '11912345679')$q$), 'sem erro', 'conta sem ficha atualiza os dados');
select testes.voltar();
select is(
  (select concat_ws('|', origem, nome, celular, email) from public.clientes where user_id = pg_temp.uid('semficha@teste.local')),
  'cadastro|Sem Ficha|11912345679|semficha@teste.local', 'a ficha criada tem origem cadastro, os dados novos e o e-mail confirmado');
select testes.como(pg_temp.uid('semficha@teste.local'));
select is(
  (select c.id = private.meu_cliente_id() from public.atualizar_meus_dados('Sem Ficha', '11912345679') c), true,
  'chamar de novo não cria outra ficha: a mesma é a que meu_cliente_id devolve');
select testes.voltar();
select is((select count(*) from public.clientes where user_id = pg_temp.uid('semficha@teste.local')), 1::bigint,
  'continua uma ficha só');

select testes.como(pg_temp.uid('naoconf@teste.local'));
select lives_ok($$select public.atualizar_meus_dados('Nao Conf', '11912345670')$$, 'conta com e-mail não confirmado e sem ficha também atualiza');
select testes.voltar();
select is((select email from public.clientes where user_id = pg_temp.uid('naoconf@teste.local')), null,
  'e-mail não confirmado não vai para a ficha');

-- ---------- aceitar_termos_vigentes ----------
select testes.como(pg_temp.uid('semaceite@teste.local'));
select is((select public.aceitar_termos_vigentes()), true, 'aceitar_termos_vigentes devolve true');
select is((select public.aceitar_termos_vigentes()), true, 'e devolve true de novo (idempotente)');
select testes.voltar();
select is(
  (select array_agg(tipo || '/' || concedido || '/' || versao_documento order by tipo) from public.consentimentos
   where cliente_id = (select id from pg_temp.fichas where quem = 'semaceite')),
  array['termos_uso/true/rascunho-2026-11-28', 'politica_privacidade/true/rascunho-2026-11-28'],
  'grava um aceite de cada documento com a versão vigente, sem duplicar na segunda chamada');

select testes.como(pg_temp.uid('ana@teste.local'));
select public.aceitar_termos_vigentes();
select testes.voltar();
select is(
  (select count(*) from public.consentimentos where cliente_id = (select id from pg_temp.fichas where quem = 'ana')
     and tipo in ('termos_uso', 'politica_privacidade')), 2::bigint,
  'quem já aceitou no cadastro não ganha linhas repetidas');

update public.configuracoes set versao_termos = 'v2-novo';
select testes.como(pg_temp.uid('semaceite@teste.local'));
select public.aceitar_termos_vigentes();
select testes.voltar();
select is(
  (select array_agg(versao_documento order by id) from public.consentimentos
   where cliente_id = (select id from pg_temp.fichas where quem = 'semaceite') and tipo = 'termos_uso'),
  array['rascunho-2026-11-28', 'v2-novo'], 'versão nova dos termos gera novo aceite');
select is(
  (select count(*) from public.consentimentos
   where cliente_id = (select id from pg_temp.fichas where quem = 'semaceite') and tipo = 'politica_privacidade'),
  1::bigint, 'e a política, que não mudou de versão, não é repetida');
update public.configuracoes set versao_termos = versao_privacidade;

-- só atualizar_meus_dados cria a ficha que falta: as outras três funções da cliente respondem DADOS_INCOMPLETOS
select testes.como(pg_temp.uid('semficha2@teste.local'));
select is(pg_temp.erro($q$select public.aceitar_termos_vigentes()$q$),
  'P0001|DADOS_INCOMPLETOS|Informe nome e celular com DDD para agendar.', 'aceitar_termos_vigentes: conta sem ficha dá DADOS_INCOMPLETOS');
select is(pg_temp.erro($q$select public.definir_consentimento_promocoes(true)$q$),
  'P0001|DADOS_INCOMPLETOS|Informe nome e celular com DDD para agendar.', 'definir_consentimento_promocoes: conta sem ficha dá DADOS_INCOMPLETOS');
select is(pg_temp.erro($q$select public.exportar_meus_dados()$q$),
  'P0001|DADOS_INCOMPLETOS|Informe nome e celular com DDD para agendar.', 'exportar_meus_dados: conta sem ficha (e não banida) dá DADOS_INCOMPLETOS');
select testes.voltar();
select is((select count(*) from public.clientes where user_id = pg_temp.uid('semficha2@teste.local')), 0::bigint,
  'nenhuma dessas três funções criou ficha');

-- ---------- exportar_meus_dados ----------
select testes.como(pg_temp.uid('ana@teste.local'));
create temp table export_ana as select public.exportar_meus_dados() as dados;
select testes.voltar();

select is((select array_agg(k order by k) from export_ana, jsonb_object_keys(dados) k),
  array['agendamentos', 'cliente', 'consentimentos', 'conta', 'feedbacks'], 'o export tem as 5 chaves');
select is((select array_agg(k order by k) from export_ana, jsonb_object_keys(dados -> 'cliente') k),
  array['celular', 'criado_em', 'email', 'id', 'nome', 'origem'], 'chaves de cliente');
select is((select array_agg(k order by k) from export_ana, jsonb_object_keys(dados -> 'conta') k),
  array['criado_em', 'email', 'email_confirmado_em'], 'chaves de conta');
select is((select array_agg(k order by k) from export_ana, jsonb_object_keys(dados -> 'consentimentos' -> 0) k),
  array['concedido', 'registrado_em', 'tipo', 'versao_documento'], 'chaves de cada consentimento');
select is((select array_agg(k order by k) from export_ana, jsonb_object_keys(dados -> 'agendamentos' -> 0) k),
  array['criado_em', 'desconto_centavos', 'fim', 'id', 'inicio', 'preco_centavos', 'servico', 'status', 'valor_final_centavos'],
  'chaves de cada agendamento');
select is((select concat_ws('|', dados #>> '{cliente,nome}', dados #>> '{cliente,origem}', dados #>> '{conta,email}')
           from export_ana), 'Ana Maria|cadastro|ana@teste.local','cliente e conta são os da própria');
select is((select count(*) from export_ana, jsonb_array_elements(dados -> 'agendamentos')), 6::bigint,
  'traz os 6 agendamentos da Ana, de qualquer status');
select is(
  (select array_agg(e ->> 'id' order by ord) from export_ana, jsonb_array_elements(dados -> 'agendamentos') with ordinality t(e, ord)),
  (select array_agg(id::text order by inicio, id) from public.agendamentos where cliente_id = (select id from pg_temp.fichas where quem = 'ana')),
  'os agendamentos vêm em ordem de início');
select is(
  (select concat_ws('|', e ->> 'servico', e ->> 'status', e ->> 'preco_centavos', e ->> 'desconto_centavos', e ->> 'valor_final_centavos')
   from export_ana, jsonb_array_elements(dados -> 'agendamentos') e where e ->> 'id' = 'a0000000-0000-0000-0000-000000000004'),
  'Gel na unha|concluido|12000|2000|10000', 'o agendamento traz serviço, status e valores');
select is(
  (select array_agg(e ->> 'tipo' || '/' || (e ->> 'concedido') order by ord)
   from export_ana, jsonb_array_elements(dados -> 'consentimentos') with ordinality t(e, ord)),
  array['termos_uso/true', 'politica_privacidade/true', 'promocoes_email/true', 'promocoes_email/false'],
  'os consentimentos vêm em ordem, com o histórico de promoções inteiro');
select is(
  (select dados::text ~ ('Bia Teste|bia@teste|' || (select id from pg_temp.fichas where quem = 'bia')
                         || '|b0000000-0000-0000-0000-00000000000[12]|' || (select id from pg_temp.fichas where quem = 'semaceite'))
   from export_ana), false, 'nada da Bia nem de outra cliente aparece no export da Ana');

select testes.como(pg_temp.uid('bia@teste.local'));
select is((select jsonb_array_length(public.exportar_meus_dados() -> 'agendamentos')), 2, 'a Bia exporta só os 2 dela');
select testes.voltar();

-- ---------- anonimizar_conta ----------
select set_config('teste.ana', pg_temp.uid('ana@teste.local')::text, true);
select set_config('teste.consent_antes',
  (select count(*) from public.consentimentos where cliente_id = (select id from pg_temp.fichas where quem = 'ana'))::text, true);

select testes.como(pg_temp.uid('ana@teste.local'));
select throws_ok($$select public.anonimizar_conta(auth.uid())$$, '42501',
  'permission denied for function anonimizar_conta', 'authenticated não executa public.anonimizar_conta');
select throws_ok($$select private.anonimizar_conta(auth.uid())$$, '42501',
  'permission denied for function anonimizar_conta', 'authenticated não executa private.anonimizar_conta');
select testes.voltar();
select testes.como_anon();
select throws_ok($$select public.anonimizar_conta(gen_random_uuid())$$, '42501',
  'permission denied for function anonimizar_conta', 'anon não executa public.anonimizar_conta');
select throws_ok($$select private.anonimizar_conta(gen_random_uuid())$$, '42501',
  'permission denied for function anonimizar_conta', 'anon não executa private.anonimizar_conta');
select testes.voltar();

select testes.como_servico();
select is(public.anonimizar_conta(current_setting('teste.ana')::uuid), '{"caminhos_imagens": []}'::jsonb,
  'service_role anonimiza pelo envelope e recebe a lista (vazia) de imagens');
select testes.voltar();

select is(
  (select concat_ws('|', (nome is null)::text, (email is null)::text, (celular is null)::text, (user_id is null)::text, (anonimizado_em is not null)::text)
   from public.clientes where id = (select id from pg_temp.fichas where quem = 'ana')),
  'true|true|true|true|true', 'a ficha fica com nome, e-mail, celular e user_id nulos e anonimizado_em preenchido');
select is(
  (select array_agg(status::text order by id) from public.agendamentos
   where id in ('a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000003')),
  array['cancelado', 'cancelado', 'cancelado'], 'os futuros confirmados e o reagendamento pendente viram cancelado');
select is(
  (select count(*) from public.historico_status
   where agendamento_id in ('a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000003')
     and status_novo = 'cancelado' and motivo = 'conta excluída'), 3::bigint,
  'o histórico guarda o motivo "conta excluída" dos 3');
select is(
  (select count(*) from public.historico_status
   where agendamento_id = 'a0000000-0000-0000-0000-000000000006' and motivo = 'conta excluída'), 0::bigint,
  'o futuro que já estava cancelado não ganha linha no histórico');
select is(
  (select array_agg(status::text order by id) from public.agendamentos
   where id in ('a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000005')),
  array['concluido', 'confirmado'], 'os passados mantêm o status');
select is(
  (select count(*) from public.agendamentos
   where id in ('a0000000-0000-0000-0000-000000000004', 'a0000000-0000-0000-0000-000000000005')
     and atualizado_em = criado_em and preco_centavos = 12000 and servico_id = '5e000000-0000-0000-0000-000000000001'
     and cliente_id = (select id from pg_temp.fichas where quem = 'ana')), 2::bigint,
  'os passados seguem intactos (data, serviço, valor e ficha), nem um update');
select is((select status::text from public.agendamentos where id = 'b0000000-0000-0000-0000-000000000001'), 'confirmado',
  'o futuro de outra cliente não é tocado');
select is(
  (select count(*)::text from public.consentimentos where cliente_id = (select id from pg_temp.fichas where quem = 'ana')),
  current_setting('teste.consent_antes'), 'os consentimentos ficam, como prova do aceite');
select is(coalesce(nullif(current_setting('app.motivo_status', true), ''), 'vazio'), 'vazio',
  'o motivo não vaza para as próximas mudanças de status da transação');

select testes.como(pg_temp.uid('ana@teste.local'));
select is(private.meu_cliente_id(), null, 'o JWT ainda vivo da Ana já não encontra ficha');
-- conta banida: a checagem de banimento vem antes de tudo, então as quatro dão NAO_AUTENTICADA, e criar_agendamento também (e nenhuma recria ficha)
select is(pg_temp.erro($q$select public.atualizar_meus_dados('Zeze Volta', '11987650001')$q$),
  'P0001|NAO_AUTENTICADA|Entre com o código enviado ao seu e-mail para continuar.', 'JWT antigo: atualizar_meus_dados dá NAO_AUTENTICADA');
select is(pg_temp.erro($q$select public.aceitar_termos_vigentes()$q$),
  'P0001|NAO_AUTENTICADA|Entre com o código enviado ao seu e-mail para continuar.', 'JWT antigo: aceitar_termos_vigentes dá NAO_AUTENTICADA');
select is(pg_temp.erro($q$select public.definir_consentimento_promocoes(true)$q$),
  'P0001|NAO_AUTENTICADA|Entre com o código enviado ao seu e-mail para continuar.', 'JWT antigo: definir_consentimento_promocoes dá NAO_AUTENTICADA');
select is(pg_temp.erro($q$select public.exportar_meus_dados()$q$),
  'P0001|NAO_AUTENTICADA|Entre com o código enviado ao seu e-mail para continuar.', 'JWT antigo: exportar_meus_dados dá NAO_AUTENTICADA');
select is(pg_temp.erro($q$select public.criar_agendamento('5e000000-0000-0000-0000-000000000001', current_date + 2, '10:00')$q$),
  'P0001|NAO_AUTENTICADA|Entre com o código enviado ao seu e-mail para agendar.', 'JWT antigo: criar_agendamento dá NAO_AUTENTICADA (conta banida)');
select testes.voltar();
select is((select count(*) from public.clientes where user_id = current_setting('teste.ana')::uuid), 0::bigint,
  'nenhuma ficha nova com o user_id da conta anonimizada');
select is((select banned_until > now() + interval '50 years' and banned_until < 'infinity'::timestamptz from auth.users where id = current_setting('teste.ana')::uuid), true,
  'anonimizar_conta bane a conta no Auth, com data futura finita');

select testes.como_servico();
select is(public.anonimizar_conta(current_setting('teste.ana')::uuid), '{"caminhos_imagens": []}'::jsonb,
  'chamar de novo é inofensivo');
select is(public.anonimizar_conta(gen_random_uuid()), '{"caminhos_imagens": []}'::jsonb,
  'conta sem ficha devolve a mesma lista, sem erro');
select testes.voltar();

-- o Auth apaga o usuário depois da anonimização (Edge Function): nada é cancelado duas vezes
select lives_ok($$delete from auth.users where id = current_setting('teste.ana')::uuid$$,
  'apagar no Auth a conta já anonimizada não dá erro');
select is(
  (select count(*) || '|' || count(distinct agendamento_id) from public.historico_status
   where agendamento_id in ('a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000003')
     and status_novo = 'cancelado'),
  '3|3', 'anonimizar e depois apagar a conta deixa uma única linha de cancelamento por agendamento futuro');

-- ---------- Privilégios ----------
select testes.como_anon();
select throws_ok($$select public.aceitar_termos_vigentes()$$, '42501', 'permission denied for function aceitar_termos_vigentes',
  'anon não executa aceitar_termos_vigentes');
select throws_ok($$select public.definir_consentimento_promocoes(true)$$, '42501', 'permission denied for function definir_consentimento_promocoes',
  'anon não executa definir_consentimento_promocoes');
select throws_ok($$select public.atualizar_meus_dados('Ana', '11912345678')$$, '42501', 'permission denied for function atualizar_meus_dados',
  'anon não executa atualizar_meus_dados');
select throws_ok($$select public.exportar_meus_dados()$$, '42501', 'permission denied for function exportar_meus_dados',
  'anon não executa exportar_meus_dados');
select throws_ok($$select private.aceitar_termos_vigentes()$$, '42501', 'permission denied for function aceitar_termos_vigentes',
  'anon não executa a função de private');
select testes.voltar();

select is(
  (select array_agg(fn || '=' || has_function_privilege('anon', fn, 'EXECUTE')::int || has_function_privilege('authenticated', fn, 'EXECUTE')::int
                    || has_function_privilege('service_role', fn, 'EXECUTE')::int order by n)
   from unnest(array[
     'public.aceitar_termos_vigentes()', 'public.definir_consentimento_promocoes(boolean)', 'public.atualizar_meus_dados(text,text)',
     'public.exportar_meus_dados()', 'public.anonimizar_conta(uuid)',
     'private.aceitar_termos_vigentes()', 'private.definir_consentimento_promocoes(boolean)', 'private.atualizar_meus_dados(text,text)',
     'private.exportar_meus_dados()', 'private.anonimizar_conta(uuid)', 'private.ficha_da_sessao(boolean)']) with ordinality t(fn, n)),
  array['public.aceitar_termos_vigentes()=010', 'public.definir_consentimento_promocoes(boolean)=010', 'public.atualizar_meus_dados(text,text)=010',
        'public.exportar_meus_dados()=010', 'public.anonimizar_conta(uuid)=001',
        'private.aceitar_termos_vigentes()=010', 'private.definir_consentimento_promocoes(boolean)=010', 'private.atualizar_meus_dados(text,text)=010',
        'private.exportar_meus_dados()=010', 'private.anonimizar_conta(uuid)=001', 'private.ficha_da_sessao(boolean)=000'],
  'matriz anon/authenticated/service_role: as 4 do site só authenticated, anonimizar_conta só service_role, o auxiliar ninguém');

select is(
  (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and not prosecdef
     and proname in ('aceitar_termos_vigentes', 'definir_consentimento_promocoes', 'atualizar_meus_dados', 'exportar_meus_dados', 'anonimizar_conta')),
  5::bigint, 'os 5 envelopes públicos são SECURITY INVOKER');
select is(
  (select count(*) from pg_proc where pronamespace = 'private'::regnamespace and prosecdef and proconfig = array['search_path=""']
     and proname in ('aceitar_termos_vigentes', 'definir_consentimento_promocoes', 'atualizar_meus_dados', 'exportar_meus_dados', 'anonimizar_conta', 'ficha_da_sessao')),
  6::bigint, 'as 6 funções de private são SECURITY DEFINER com search_path vazio');

select * from finish();
rollback;
