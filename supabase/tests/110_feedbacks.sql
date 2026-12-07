begin;
select plan(23);

insert into public.categorias_servico (nome) values ('Esmaltação');
insert into public.servicos (id, slug, nome, nome_curto, duracao_min, preco_centavos, categoria_id) values
  ('5e000000-0000-0000-0000-000000000001', 'gel', 'Gel na unha', 'Gel', 60, 12000, (select id from public.categorias_servico limit 1));

select testes.criar_usuaria('ana@teste.local', 'Ana Maria Teste', '11987654321');
select testes.criar_usuaria('bia@teste.local', 'Bia Teste', '11987654322');
select testes.criar_usuaria('rachel@teste.local', 'Rachel Admin', '11987654329');
select testes.promover_admin((select id from auth.users where email = 'rachel@teste.local'));

create function pg_temp.uid(p_email text) returns uuid language sql stable as $$ select id from auth.users where email = p_email $$;
grant execute on function pg_temp.uid(text) to public;
create function pg_temp.erro(p_sql text) returns text language plpgsql as $$
declare v_msg text;
begin
  execute p_sql;
  return 'sem erro';
exception when others then
  get stacked diagnostics v_msg = message_text;
  return v_msg;
end $$;
grant execute on function pg_temp.erro(text) to public;

create function pg_temp.reserva(p_id uuid, p_email text, p_dias int, p_status public.status_agendamento) returns void language sql as $$
  insert into public.agendamentos (id, cliente_id, servico_id, inicio, duracao_min, intervalo_min, status, origem, preco_centavos, prazo_cancelamento_horas)
  values (p_id, (select id from public.clientes where user_id = pg_temp.uid(p_email)), '5e000000-0000-0000-0000-000000000001',
          now() - p_dias * interval '1 day', 60, 0, p_status, 'site', 12000, 48)
$$;
select pg_temp.reserva('a1000000-0000-0000-0000-000000000001', 'ana@teste.local', 3, 'concluido');
select pg_temp.reserva('a1000000-0000-0000-0000-000000000002', 'ana@teste.local', 4, 'concluido');
select pg_temp.reserva('a1000000-0000-0000-0000-000000000003', 'ana@teste.local', -2, 'confirmado'); -- futuro, não concluído

-- ---------- Cliente envia ----------
select testes.como(pg_temp.uid('ana@teste.local'));
select is(
  (select concat_ws('|', nota, comentario, autoriza_publicacao, nome_exibicao, status) from public.enviar_feedback(
     'a1000000-0000-0000-0000-000000000001', 5, '  Amei o resultado!  ', true)),
  '5|Amei o resultado!|t|Ana|pendente', 'envia: comentário aparado, só o primeiro nome e começa pendente');
select is(pg_temp.erro($q$select public.enviar_feedback('a1000000-0000-0000-0000-000000000001', 4, null, true)$q$),
  'FEEDBACK_JA_ENVIADO', 'um feedback por atendimento');
select is(pg_temp.erro($q$select public.enviar_feedback('a1000000-0000-0000-0000-000000000003', 4, null, true)$q$),
  'FEEDBACK_NAO_PERMITIDO', 'atendimento que não foi concluído não recebe feedback');
select is(pg_temp.erro($q$select public.enviar_feedback('a1000000-0000-0000-0000-000000000002', 0, null, true)$q$), 'NOTA_INVALIDA', 'nota 0 é recusada');
select is(pg_temp.erro($q$select public.enviar_feedback('a1000000-0000-0000-0000-000000000002', 6, null, true)$q$), 'NOTA_INVALIDA', 'nota 6 é recusada');
select is(pg_temp.erro($q$select public.enviar_feedback('a1000000-0000-0000-0000-000000000002', null, null, true)$q$), 'NOTA_INVALIDA', 'sem nota é recusado');
select is(pg_temp.erro(format($q$select public.enviar_feedback('a1000000-0000-0000-0000-000000000002', 5, %L, true)$q$, repeat('a', 501))),
  'COMENTARIO_LONGO', 'comentário acima de 500 caracteres é recusado');
-- sem autorização: guarda a nota, mas sem nome e sem caminho para o site
select is(
  (select concat_ws('|', autoriza_publicacao, nome_exibicao is null, comentario is null) from public.enviar_feedback(
     'a1000000-0000-0000-0000-000000000002', 3, '   ', null)),
  'f|t|t', 'sem autorização: não guarda nome, e comentário em branco vira nulo');
select is((select array_agg(avaliado order by inicio) from public.meus_agendamentos), array[true, true, false],
  'meus_agendamentos diz o que já foi avaliado');
select is((select count(*) from public.feedbacks), 2::bigint, 'ela vê os próprios feedbacks');
select testes.voltar();

-- outra cliente não avalia atendimento alheio nem vê feedback alheio
select testes.como(pg_temp.uid('bia@teste.local'));
select is(pg_temp.erro($q$select public.enviar_feedback('a1000000-0000-0000-0000-000000000002', 5, null, true)$q$),
  'FEEDBACK_NAO_PERMITIDO', 'não avalia o atendimento de outra pessoa');
select is((select count(*) from public.feedbacks), 0::bigint, 'não vê o feedback de outra pessoa');
select testes.voltar();

select testes.como_anon();
select is(pg_temp.erro($q$select public.enviar_feedback('a1000000-0000-0000-0000-000000000002', 5, null, true)$q$),
  'permission denied for function enviar_feedback', 'anon não envia feedback');
select is(pg_temp.erro('select * from public.feedbacks'), 'permission denied for table feedbacks', 'anon não lê a tabela');
select is((select count(*) from public.feedbacks_publicados()), 0::bigint, 'nada aparece no site antes da aprovação');
select testes.voltar();

-- ---------- Admin modera ----------
select testes.como(pg_temp.uid('ana@teste.local'));
select is(pg_temp.erro($q$select public.admin_moderar_feedback((select id from public.feedbacks limit 1), 'aprovado')$q$),
  'ACESSO_NEGADO', 'quem não é administradora não modera');
select testes.voltar();

select testes.como(pg_temp.uid('rachel@teste.local'), 'aal2');
select is((select count(*) from public.feedbacks_admin), 2::bigint, 'a administradora vê todos, com nome da cliente e serviço');
select is(pg_temp.erro($q$select public.admin_moderar_feedback((select id from public.feedbacks where nota = 3), 'aprovado')$q$),
  'SEM_AUTORIZACAO', 'sem autorização da cliente não dá para aprovar');
select is((select status::text from public.admin_moderar_feedback((select id from public.feedbacks where nota = 5), 'aprovado')),
  'aprovado', 'aprova o autorizado');
select testes.voltar();

select testes.como_anon();
select is((select concat_ws('|', nota, comentario, nome_exibicao) from public.feedbacks_publicados()), '5|Amei o resultado!|Ana',
  'o site mostra nota, comentário e primeiro nome');
select testes.voltar();

-- ---------- Conta excluída ----------
select private.anonimizar_conta(pg_temp.uid('ana@teste.local'));
select is((select concat_ws('|', comentario is null, nome_exibicao is null, status) from public.feedbacks where nota = 5), 't|t|oculto',
  'ao excluir a conta, comentário e nome saem e o feedback some do site');
select testes.como_anon();
select is((select count(*) from public.feedbacks_publicados()), 0::bigint, 'o feedback da conta excluída não aparece mais');
select testes.voltar();
select is((select count(*) from public.feedbacks where nota = 5), 1::bigint, 'a nota continua, sem identificação');

select * from finish();
rollback;
