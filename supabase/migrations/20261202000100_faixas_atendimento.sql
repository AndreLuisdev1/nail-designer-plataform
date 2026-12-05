-- A Rachel define as janelas de atendimento semana a semana, com data (substitui o expediente fixo por dia da semana).
create table public.faixas_atendimento (
  id bigint generated always as identity primary key,
  data date not null,
  hora_inicio time not null check (extract(second from hora_inicio) = 0),
  hora_fim time not null check (extract(second from hora_fim) = 0),
  criado_em timestamptz not null default now(),
  check (hora_fim > hora_inicio),
  constraint faixas_sem_sobreposicao exclude using gist (data with =, faixa_horario(hora_inicio, hora_fim, '[)') with &&)
);
comment on table public.faixas_atendimento is 'Janelas de atendimento por data, hora local de São Paulo (RF-20). Não há FK de agendamentos para cá: mexer nas faixas nunca apaga agendamentos.';
create index faixas_atendimento_data on public.faixas_atendimento (data);
alter table public.faixas_atendimento enable row level security;

grant select on public.faixas_atendimento to anon, authenticated;
grant insert, update, delete on public.faixas_atendimento to authenticated;

-- a política da admin chama hoje() como authenticated; definer evita dar EXECUTE também em fuso()
alter function private.hoje() security definer;
grant execute on function private.hoje() to authenticated;

create policy faixas_leitura on public.faixas_atendimento for select to anon, authenticated using (true);
-- só a admin mexe, e só de hoje em diante: faixa de dia que já passou fica como histórico
create policy faixas_admin on public.faixas_atendimento for all to authenticated
  using ((select private.eh_admin()) and data >= (select private.hoje()))
  with check ((select private.eh_admin()) and data >= (select private.hoje()));

-- o expediente não vira faixa sozinho (faixa tem data): com linhas, a migração para em vez de apagá-las
do $$ begin
  if exists (select 1 from public.expediente) then
    raise exception 'public.expediente tem linhas: guarde-as e esvazie a tabela antes de aplicar esta migração';
  end if;
end $$;

drop table public.expediente;

-- slots_livres igual à versão de 20261201000500, lendo faixas_atendimento no lugar de expediente
create or replace function private.slots_livres(p_servico_id uuid, p_de date, p_ate date)
returns table (data date, hora time, inicio timestamptz)
language sql stable security definer set search_path = '' as $$
  with cfg as (
    select s.duracao_min, c.intervalo_min, c.passo_min, c.antecedencia_min,
           greatest(coalesce(p_de, private.hoje()), private.hoje()) as de,
           least(coalesce(p_ate, private.ultimo_dia_aberto()), private.ultimo_dia_aberto()) as ate
    from public.configuracoes c
    join public.servicos s on s.id = p_servico_id and s.ativo
  ),
  janela as (
    select (cfg.de - 1)::timestamp at time zone private.fuso() as ini,
           (cfg.ate + 2)::timestamp at time zone private.fuso() as fim
    from cfg
  ),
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
  -- inícios de passo_min em passo_min em cada faixa do dia, enquanto a duração cabe até o fim da faixa
  candidatos as (
    select dia.data,
           j.hora_inicio + k.n * cfg.passo_min * interval '1 minute' as hora,
           cfg.duracao_min, cfg.intervalo_min, cfg.antecedencia_min
    from cfg
    cross join lateral generate_series(0, cfg.ate - cfg.de) as g(n)
    cross join lateral (select cfg.de + g.n as data) dia
    join public.faixas_atendimento j on j.data = dia.data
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
