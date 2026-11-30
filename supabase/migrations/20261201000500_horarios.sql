-- Horários disponíveis (RF-12, RF-21). O site chama só public.horarios_disponiveis; o resto fica em private.

-- Último dia aberto: dias_abertos dias corridos, contando hoje (decisão de 30/11)
create function private.ultimo_dia_aberto() returns date
language sql stable set search_path = '' as $$
  select private.hoje() + (c.dias_abertos - 1) from public.configuracoes c
$$;

-- Horários livres do serviço entre p_de e p_ate (cortados em [hoje, último dia aberto]); a conta é toda no fuso de São Paulo.
-- Definer: lê agendamentos e bloqueios, que o público não enxerga. Não devolve nenhum dado pessoal.
create function private.slots_livres(p_servico_id uuid, p_de date, p_ate date)
returns table (data date, hora time, inicio timestamptz)
language sql stable security definer set search_path = '' as $$
  with cfg as (
    select s.duracao_min, c.intervalo_min, c.passo_min, c.antecedencia_min,
           greatest(coalesce(p_de, private.hoje()), private.hoje()) as de,
           least(coalesce(p_ate, private.ultimo_dia_aberto()), private.ultimo_dia_aberto()) as ate
    from public.configuracoes c
    join public.servicos s on s.id = p_servico_id and s.ativo
  ),
  -- janela de busca: um dia a mais antes cobre o atendimento (até 12 h + 2 h) que invade o primeiro dia; um dia a mais
  -- depois cobre o último horário do dia mais o intervalo, que pode tocar as primeiras horas do dia seguinte
  janela as (
    select (cfg.de - 1)::timestamp at time zone private.fuso() as ini,
           (cfg.ate + 2)::timestamp at time zone private.fuso() as fim
    from cfg
  ),
  -- só quem ocupa a agenda e cai na janela (bloqueios e agendamentos antigos nunca entram na comparação por horário)
  ocupados as materialized (
    select a.inicio, a.fim_com_intervalo
    from public.agendamentos a, janela j
    where a.status in ('confirmado', 'reagendamento_pendente', 'concluido')
      and a.inicio >= j.ini and a.inicio < j.fim
  ),
  bloqueados as materialized (
    select b.inicio, b.fim
    from public.bloqueios b, janela j
    where b.fim > j.ini and b.inicio < j.fim
  ),
  -- inícios de passo_min em passo_min em cada janela do expediente, enquanto a duração cabe até o fim da janela
  candidatos as (
    select dia.data,
           j.hora_inicio + k.n * cfg.passo_min * interval '1 minute' as hora,
           cfg.duracao_min, cfg.intervalo_min, cfg.antecedencia_min
    from cfg
    cross join lateral generate_series(0, cfg.ate - cfg.de) as g(n)
    cross join lateral (select cfg.de + g.n as data) dia
    join public.expediente j on j.dia_semana = extract(dow from dia.data)
    cross join lateral (select (extract(epoch from j.hora_fim - j.hora_inicio) / 60)::int as janela_min) w
    cross join lateral generate_series(0, (w.janela_min - cfg.duracao_min) / cfg.passo_min) as k(n)
    where w.janela_min >= cfg.duracao_min
  )
  select c.data, c.hora, t.inicio
  from candidatos c
  cross join lateral (select (c.data + c.hora) at time zone private.fuso() as inicio) t
  where t.inicio >= now() + c.antecedencia_min * interval '1 minute'
    and not exists (
      select 1 from bloqueados b
      where b.inicio < t.inicio + c.duracao_min * interval '1 minute' and b.fim > t.inicio)
    and not exists (
      select 1 from ocupados o
      where o.inicio < t.inicio + (c.duracao_min + c.intervalo_min) * interval '1 minute' and o.fim_com_intervalo > t.inicio)
  order by c.data, c.hora
$$;

-- Única função de private que o público executa: devolve a hora como texto HH:MM. Por ser definer, quem chama
-- não precisa de EXECUTE em slots_livres nem de acesso às tabelas.
create function private.horarios_disponiveis_impl(p_servico_id uuid, p_de date, p_ate date)
returns table (data date, hora text, inicio timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.data, to_char(s.hora, 'HH24:MI'), s.inicio from private.slots_livres(p_servico_id, p_de, p_ate) s
$$;

create function public.horarios_disponiveis(p_servico_id uuid, p_de date default null, p_ate date default null)
returns table (data date, hora text, inicio timestamptz)
language sql stable security invoker set search_path = '' as $$ select * from private.horarios_disponiveis_impl(p_servico_id, p_de, p_ate) $$;

-- a janela de busca de slots_livres filtra bloqueios por fim; sem índice o custo cresceria com todos os bloqueios já criados
create index bloqueios_fim on public.bloqueios (fim);

revoke execute on function private.ultimo_dia_aberto() from public;
revoke execute on function private.slots_livres(uuid, date, date) from public;
revoke execute on function private.horarios_disponiveis_impl(uuid, date, date) from public;
revoke execute on function public.horarios_disponiveis(uuid, date, date) from public;

-- anon e authenticated precisam atravessar private até a função acima (USAGE, nunca CREATE)
grant usage on schema private to anon, authenticated;
grant execute on function private.horarios_disponiveis_impl(uuid, date, date) to anon, authenticated;
grant execute on function public.horarios_disponiveis(uuid, date, date) to anon, authenticated;
