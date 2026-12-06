begin;
select plan(40);

-- Portado de frontend/app/features/agendamento/lib/agenda.test.ts (horariosLivres e proximosDias).
-- Diferenças deliberadas do TypeScript:
--  * a antecedência é um instante (agora + antecedencia_min), não só a comparação no dia de hoje;
--  * o horizonte é de dias corridos (dias_abertos, contando hoje), não de dias com faixa;
--  * a lista de dias vem de horarios_disponiveis e inclui hoje se ainda sobrar horário.
-- Nenhuma data é fixa: tudo parte de testes.proxima_data (data local de São Paulo), então vale em qualquer dia e nos dois fusos.

-- ---------- Fixtures ----------
insert into public.categorias_servico (nome) values ('Esmaltação');
insert into public.servicos (id, slug, nome, nome_curto, duracao_min, preco_centavos, categoria_id, ativo) values
  ('5e000000-0000-0000-0000-000000000001', 'gel', 'Gel na unha', 'Gel', 60, 12000, (select id from public.categorias_servico limit 1), true),
  ('5e000000-0000-0000-0000-000000000002', 'longo', 'Serviço longo', 'Longo', 150, 30000, (select id from public.categorias_servico limit 1), true),
  ('5e000000-0000-0000-0000-000000000003', 'curto', 'Serviço curto', 'Curto', 30, 5000, (select id from public.categorias_servico limit 1), true),
  ('5e000000-0000-0000-0000-000000000004', 'inativo', 'Serviço inativo', 'Inativo', 30, 5000, (select id from public.categorias_servico limit 1), false);
insert into public.clientes (id, origem, nome) values ('c1000000-0000-0000-0000-000000000001', 'manual', 'Maria Manual');

-- terça (2) e quarta (3): manhã e tarde com pausa de almoço; sábado (6): só de manhã
-- (faixas em todas as terças, quartas e sábados do horizonte)
select testes.faixas(private.hoje() + g, private.hoje() + g, t.ini, t.fim)
from generate_series(0, 100) g,
     (values (2, '09:00'::time, '12:00'::time), (2, '13:00', '18:00'), (3, '09:00', '12:00'), (3, '13:00', '18:00'), (6, '09:00', '13:00')) t(dow, ini, fim)
where extract(dow from private.hoje() + g) = t.dow;
-- intervalo 15 min e passo 30 min (padrões); antecedência zerada nos casos que não a testam
update public.configuracoes set antecedencia_min = 0;

create function pg_temp.horas(p_servico uuid, p_data date) returns text[] language sql stable as $$
  select coalesce(array_agg(hora order by hora), '{}') from public.horarios_disponiveis(p_servico, p_data, p_data)
$$;

-- p_inicio é hora local de São Paulo; o intervalo de 15 min é copiado, como na criação real
create function pg_temp.agendar(
  p_inicio timestamp, p_dur int, p_status status_agendamento default 'confirmado',
  p_grupo uuid default null, p_substitui uuid default null
) returns uuid language sql as $$
  insert into public.agendamentos (grupo_id, substitui_id, cliente_id, servico_id, inicio, duracao_min, intervalo_min,
                                   status, origem, preco_centavos, prazo_cancelamento_horas)
  values (p_grupo, p_substitui, 'c1000000-0000-0000-0000-000000000001', '5e000000-0000-0000-0000-000000000003',
          p_inicio at time zone 'America/Sao_Paulo', p_dur, 15, p_status, 'manual', 5000, 48)
  returning id
$$;

-- ---------- horariosLivres ----------
select is(pg_temp.horas('5e000000-0000-0000-0000-000000000002', testes.proxima_data(2, 1)),
  array['09:00', '09:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30'],
  'só oferece horário em que a duração cabe inteira na janela (150 min: manhã só 09:00 e 09:30)');

select pg_temp.agendar(testes.proxima_data(2, 2) + time '10:00', 60);
select is((pg_temp.horas('5e000000-0000-0000-0000-000000000003', testes.proxima_data(2, 2)))[1:3],
  array['09:00', '11:30', '13:00'],
  'respeita a reserva das 10:00 às 11:00 e o intervalo de 15 min dos dois lados');

select pg_temp.agendar(testes.proxima_data(2, 1) + 1 + time '09:00', 300);
select is((pg_temp.horas('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1)))[1:1], array['09:00'],
  'ignora reservas de outros dias');

select is(pg_temp.horas('5e000000-0000-0000-0000-000000000003', testes.proxima_data(1, 1)), '{}'::text[],
  'não oferece nada em dia sem faixa (segunda)');

-- TS: "agora 10:05 + 60 min" no dia. Aqui o corte é o instante terça 11:05 (agora + antecedência): 11:00 sai e 11:30 não cabe (60 min).
update public.configuracoes set antecedencia_min =
  floor(extract(epoch from ((testes.proxima_data(2, 1) + time '11:05') at time zone 'America/Sao_Paulo' - now())) / 60);
select is((pg_temp.horas('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1)))[1:2], array['13:00', '13:30'],
  'só horários depois da antecedência mínima (instante de corte 11:05)');

-- diferença do TS: o corte vale entre dias. Corte na quarta 09:45: a terça inteira some e a quarta começa às 10:00.
update public.configuracoes set antecedencia_min =
  floor(extract(epoch from ((testes.proxima_data(2, 0) + 1 + time '09:45') at time zone 'America/Sao_Paulo' - now())) / 60);
select is(pg_temp.horas('5e000000-0000-0000-0000-000000000003', testes.proxima_data(2, 0)), '{}'::text[],
  'a antecedência é um instante: o dia anterior ao corte fica sem horários');
select is((pg_temp.horas('5e000000-0000-0000-0000-000000000003', testes.proxima_data(2, 0) + 1))[1:2], array['10:00', '10:30'],
  'a antecedência é um instante: o dia do corte começa no primeiro passo depois dele');
update public.configuracoes set antecedencia_min = 0;

-- ---------- proximosDias ----------
-- TS: hoje = sábado, 3 dias, a partir de amanhã -> terça, quarta, sábado. Aqui: p_de = domingo, os 3 primeiros dias com horário.
select is(
  (select array_agg(data order by data) from (
    select distinct data from public.horarios_disponiveis('5e000000-0000-0000-0000-000000000003', testes.proxima_data(6, 2) + 1, null)
    order by data limit 3) d),
  array[testes.proxima_data(6, 2) + 3, testes.proxima_data(6, 2) + 4, testes.proxima_data(6, 2) + 7],
  'lista só os próximos dias com faixa, a partir de p_de (terça, quarta, sábado seguintes)');

-- ---------- Faixas ----------
-- (a) dia sem faixa já está coberto acima (segunda). (b) duas faixas no dia: horários nas duas e nenhum na pausa
-- semana 2: a quarta da semana 1 pode ser o dia seguinte à terça já reservada acima, conforme o dia em que roda
select is(pg_temp.horas('5e000000-0000-0000-0000-000000000001', testes.proxima_data(3, 2)),
  array['09:00', '09:30', '10:00', '10:30', '11:00', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00'],
  'duas faixas no mesmo dia geram horários nas duas e nenhum na pausa (12:00 às 13:00)');
-- (c) faixa mais curta que o serviço
select testes.faixas(testes.proxima_data(4, 1), testes.proxima_data(4, 1), '09:00', '09:45');
select is(pg_temp.horas('5e000000-0000-0000-0000-000000000001', testes.proxima_data(4, 1)), '{}'::text[],
  'faixa mais curta que a duração do serviço (45 min para 60) não gera horário');
select is(pg_temp.horas('5e000000-0000-0000-0000-000000000003', testes.proxima_data(4, 1)), array['09:00'],
  'a mesma faixa de 45 min serve a um serviço de 30 min (só às 09:00: às 09:30 não cabe)');
-- (d) faixa além de dias_abertos
update public.configuracoes set dias_abertos = 3;
select is(pg_temp.horas('5e000000-0000-0000-0000-000000000003', testes.proxima_data(2, 2)), '{}'::text[],
  'faixa em dia além de dias_abertos não aparece');
update public.configuracoes set dias_abertos = 30;

-- ---------- Bloqueios ----------
insert into public.bloqueios (inicio, fim) values
  ((testes.proxima_data(2, 3) + time '10:00') at time zone 'America/Sao_Paulo', (testes.proxima_data(2, 3) + time '11:00') at time zone 'America/Sao_Paulo'),
  ((testes.proxima_data(2, 3) + 1)::timestamp at time zone 'America/Sao_Paulo', (testes.proxima_data(2, 3) + 2)::timestamp at time zone 'America/Sao_Paulo');
select is((pg_temp.horas('5e000000-0000-0000-0000-000000000003', testes.proxima_data(2, 3)))[1:4],
  array['09:00', '09:30', '11:00', '11:30'], 'bloqueio das 10:00 às 11:00 tira só a faixa tocada');
select is(pg_temp.horas('5e000000-0000-0000-0000-000000000003', testes.proxima_data(2, 3) + 1), '{}'::text[],
  'bloqueio do dia inteiro (meia-noite local à meia-noite seguinte) não deixa horário');

-- ---------- Agenda de outra pessoa ----------
-- sábado, 10:30 às 11:30 (+15 min de folga até 11:45): 10:00 sai porque o fim + 15 min passa de 10:30; 11:30 sai pela folga depois
select pg_temp.agendar(testes.proxima_data(6, 1) + time '10:30', 60);
select is(pg_temp.horas('5e000000-0000-0000-0000-000000000003', testes.proxima_data(6, 1)),
  array['09:00', '09:30', '12:00', '12:30'], 'agendamento de outra pessoa tira o horário e a folga de 15 min dos dois lados');

-- cancelado, faltou, recusado e reagendado não ocupam a agenda
select pg_temp.agendar(testes.proxima_data(6, 3) + time '09:00', 60, s)
from unnest(array['cancelado', 'faltou', 'recusado', 'reagendado']::status_agendamento[]) s;
select is(pg_temp.horas('5e000000-0000-0000-0000-000000000003', testes.proxima_data(6, 3)),
  array['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'],
  'cancelado, faltou, recusado e reagendado não ocupam a agenda');

-- concluído (09:00) e reagendamento pendente (14:00, mesmo grupo do concluído) ocupam
create temp table base as select pg_temp.agendar(testes.proxima_data(2, 2) + 1 + time '09:00', 30, 'concluido') as id;
select pg_temp.agendar(testes.proxima_data(2, 2) + 1 + time '14:00', 30, 'reagendamento_pendente', (select id from base), (select id from base));
select is(pg_temp.horas('5e000000-0000-0000-0000-000000000003', testes.proxima_data(2, 2) + 1),
  array['10:00', '10:30', '11:00', '11:30', '13:00', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30'],
  'concluído e reagendamento pendente ocupam a agenda');

-- ---------- Serviço ----------
select is((select count(*) from public.horarios_disponiveis('5e000000-0000-0000-0000-000000000004')), 0::bigint,
  'serviço inativo devolve 0 linhas');
select is((select count(*) from public.horarios_disponiveis('5e000000-0000-0000-0000-0000000000ff')), 0::bigint,
  'serviço inexistente devolve 0 linhas');

-- ---------- Horizonte ----------
update public.configuracoes set dias_abertos = 7;
select is(private.ultimo_dia_aberto(), private.hoje() + 6, 'horizonte = dias corridos, contando hoje (7 dias = hoje + 6)');
select is(
  (select max(data) from public.horarios_disponiveis('5e000000-0000-0000-0000-000000000003', null, private.hoje() + 500)),
  (select max(private.hoje() + g) from generate_series(0, 6) g where extract(dow from private.hoje() + g) in (2, 3, 6)),
  'p_ate além do horizonte é cortado no último dia aberto');
select is(
  (select min(data) >= private.hoje() from public.horarios_disponiveis('5e000000-0000-0000-0000-000000000003', private.hoje() - 100, null)),
  true, 'p_de no passado é cortado em hoje');
update public.configuracoes set dias_abertos = 1;
select is(private.ultimo_dia_aberto(), private.hoje(), 'com 1 dia aberto o horizonte é só hoje');
update public.configuracoes set dias_abertos = 30;
select is((select count(*) from public.horarios_disponiveis('5e000000-0000-0000-0000-000000000003', private.hoje() + 10, private.hoje() + 5)),
  0::bigint, 'p_de depois de p_ate devolve 0 linhas');
select is((select count(*) from public.horarios_disponiveis('5e000000-0000-0000-0000-000000000003', private.hoje() + 100, null)),
  0::bigint, 'intervalo todo depois do horizonte devolve 0 linhas');

-- ---------- Bloqueios fora da janela de busca ----------
-- a busca só olha bloqueios que tocam [hoje - 1, último dia aberto + 2); o resultado tem de ser o mesmo de olhar todos
create temp table antes_bloqueios as select * from public.horarios_disponiveis('5e000000-0000-0000-0000-000000000003');
insert into public.bloqueios (inicio, fim) values
  ((private.hoje() - 30)::timestamp at time zone 'America/Sao_Paulo', private.hoje()::timestamp at time zone 'America/Sao_Paulo');
select set_eq('select * from public.horarios_disponiveis(''5e000000-0000-0000-0000-000000000003'')', 'select * from antes_bloqueios',
  'bloqueio que terminou ontem não tira nenhum horário de hoje em diante');
insert into public.bloqueios (inicio, fim) values
  ((private.ultimo_dia_aberto() + 1)::timestamp at time zone 'America/Sao_Paulo', (private.ultimo_dia_aberto() + 4)::timestamp at time zone 'America/Sao_Paulo');
select set_eq('select * from public.horarios_disponiveis(''5e000000-0000-0000-0000-000000000003'')', 'select * from antes_bloqueios',
  'bloqueio que começa depois do horizonte não tira nenhum horário');

-- horizonte terminando numa terça; bloqueio de 14:00 até as 06:00 do dia seguinte (atravessa a meia-noite do último dia)
update public.configuracoes set dias_abertos = testes.proxima_data(2, 1) - private.hoje() + 1;
insert into public.bloqueios (inicio, fim) values
  ((testes.proxima_data(2, 1) + time '14:00') at time zone 'America/Sao_Paulo', (testes.proxima_data(2, 1) + 1 + time '06:00') at time zone 'America/Sao_Paulo');
select is(private.ultimo_dia_aberto(), testes.proxima_data(2, 1), 'o horizonte do teste termina na terça escolhida');
select is(pg_temp.horas('5e000000-0000-0000-0000-000000000003', testes.proxima_data(2, 1)),
  array['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '13:00', '13:30'],
  'bloqueio que atravessa a meia-noite do último dia ainda tira os horários desse dia');
delete from public.bloqueios where inicio = (testes.proxima_data(2, 1) + time '14:00') at time zone 'America/Sao_Paulo';
update public.configuracoes set dias_abertos = 30;

-- ---------- Formato e fuso ----------
select is((select count(*) > 0 and bool_and(hora ~ '^[0-9]{2}:[0-9]{2}$') from public.horarios_disponiveis('5e000000-0000-0000-0000-000000000001')),
  true, 'a hora vem como HH:MM, sem segundos');
select is(
  (select inicio from public.horarios_disponiveis('5e000000-0000-0000-0000-000000000001', testes.proxima_data(2, 1), testes.proxima_data(2, 1))
    order by hora limit 1),
  (testes.proxima_data(2, 1) + time '09:00') at time zone 'America/Sao_Paulo', 'inicio é o instante da hora local de São Paulo');

set local timezone = 'UTC';
create temp table lista_utc as select * from public.horarios_disponiveis('5e000000-0000-0000-0000-000000000001');
set local timezone = 'Pacific/Kiritimati';
create temp table lista_kiritimati as select * from public.horarios_disponiveis('5e000000-0000-0000-0000-000000000001');
reset timezone;
select is((select count(*) from lista_kiritimati), (select count(*) from lista_utc), 'mesma quantidade de horários com a sessão em UTC e em Pacific/Kiritimati');
select set_eq('select * from lista_kiritimati', 'select * from lista_utc', 'mesmos dias, horas e instantes nos dois fusos');

-- ---------- Privilégios e retorno ----------
select is(
  array[has_function_privilege('anon', 'public.horarios_disponiveis(uuid,date,date)', 'EXECUTE'),
        has_function_privilege('authenticated', 'public.horarios_disponiveis(uuid,date,date)', 'EXECUTE')],
  array[true, true], 'anon e authenticated executam public.horarios_disponiveis');
select is(
  array[has_function_privilege('anon', 'private.slots_livres(uuid,date,date)', 'EXECUTE'),
        has_function_privilege('authenticated', 'private.slots_livres(uuid,date,date)', 'EXECUTE'),
        has_function_privilege('anon', 'private.ultimo_dia_aberto()', 'EXECUTE'),
        has_function_privilege('authenticated', 'private.ultimo_dia_aberto()', 'EXECUTE'),
        has_schema_privilege('anon', 'private', 'CREATE'),
        has_schema_privilege('authenticated', 'private', 'CREATE')],
  array[false, false, false, false, false, false], 'slots_livres e ultimo_dia_aberto não são executáveis por anon e authenticated, nem CREATE em private');
select isnt_definer('public', 'horarios_disponiveis', array['uuid', 'date', 'date'], 'o envelope de public é SECURITY INVOKER');
select is_definer('private', 'horarios_disponiveis_impl', array['uuid', 'date', 'date'], 'a função de private é SECURITY DEFINER');
select is((select proargnames from pg_proc where oid = 'public.horarios_disponiveis(uuid,date,date)'::regprocedure),
  array['p_servico_id', 'p_de', 'p_ate', 'data', 'hora', 'inicio'], 'o retorno é só data, hora e inicio (nenhum dado pessoal)');

-- como anon e como authenticated: a lista sai, mas a função interna e as tabelas continuam fechadas
select testes.como_anon();
create temp table r_anon (quem text, resultado text);
do $$ begin
  insert into r_anon select 'horarios', (count(*) > 0)::text from public.horarios_disponiveis('5e000000-0000-0000-0000-000000000003');
  begin perform count(*) from private.slots_livres('5e000000-0000-0000-0000-000000000003', null, null); insert into r_anon values ('slots_livres', 'executou');
  exception when insufficient_privilege then insert into r_anon values ('slots_livres', 'negado'); end;
  begin perform count(*) from public.agendamentos; insert into r_anon values ('agendamentos', 'leu');
  exception when insufficient_privilege then insert into r_anon values ('agendamentos', 'negado'); end;
end $$;
reset role; -- testes.voltar() não é executável por anon, que é quem está ativo aqui
select is((select array_agg(quem || ':' || resultado order by quem) from r_anon),
  array['agendamentos:negado', 'horarios:true', 'slots_livres:negado'], 'anon lista horários, mas não chama a função interna nem lê agendamentos');

select testes.como(gen_random_uuid());
create temp table r_auth (quem text, resultado text);
do $$ begin
  insert into r_auth select 'horarios', (count(*) > 0)::text from public.horarios_disponiveis('5e000000-0000-0000-0000-000000000003');
  begin perform count(*) from private.slots_livres('5e000000-0000-0000-0000-000000000003', null, null); insert into r_auth values ('slots_livres', 'executou');
  exception when insufficient_privilege then insert into r_auth values ('slots_livres', 'negado'); end;
  begin insert into r_auth select 'agendamentos', count(*) || ' linhas' from public.agendamentos;
  exception when insufficient_privilege then insert into r_auth values ('agendamentos', 'negado'); end;
end $$;
reset role; -- testes.voltar() não é executável por anon, que é quem está ativo aqui
select is((select array_agg(quem || ':' || resultado order by quem) from r_auth),
  array['agendamentos:0 linhas', 'horarios:true', 'slots_livres:negado'],
  'authenticated lista horários, mas não chama a função interna e a RLS não lhe mostra os agendamentos alheios');

select * from finish();
rollback;
