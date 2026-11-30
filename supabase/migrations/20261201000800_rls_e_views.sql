-- RLS, grants e views (seção 7 do spec). Os grants dizem o que cada papel pode tentar; as políticas, quais linhas.
-- anon é só a visitante; a admin é uma authenticated com linha em private.admins e sessão aal2.

-- ---------- Admin ----------
-- Admin = linha aqui (nunca claim do JWT nem user_metadata/app_metadata): apagar a linha corta o acesso na hora.
create table private.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  criado_em timestamptz not null default now()
);
comment on table private.admins is 'Quem é admin. Só código SECURITY DEFINER lê; nenhum papel da API tem privilégio.';
alter table private.admins enable row level security;
revoke all on private.admins from public, anon, authenticated, service_role;

-- Definer porque ninguém da API lê private.admins; aal2 = TOTP concluído nesta sessão.
create function private.eh_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
     and exists (select 1 from private.admins a where a.user_id = (select auth.uid()))
$$;
revoke execute on function private.eh_admin() from public, anon, service_role;
grant execute on function private.eh_admin() to authenticated;

-- ---------- Grants ----------
-- Hoje o estado já vem dos default privileges da 0100; aqui fica explícito, tabela por tabela.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant select on public.configuracoes, public.categorias_servico, public.servicos, public.expediente to anon, authenticated;
-- só as regras da agenda; id e atualizado_em nunca
grant update (intervalo_min, passo_min, antecedencia_min, dias_abertos, prazo_cancelamento_horas, max_agendamentos_futuros,
              max_tentativas_cupom_hora, moderacao_previa_feedback, versao_termos, versao_privacidade)
  on public.configuracoes to authenticated;
grant insert, update, delete on public.categorias_servico, public.servicos, public.expediente to authenticated;
grant select, insert, update, delete on public.bloqueios to authenticated;
-- tabelas sensíveis: só leitura; escrita só pelas RPCs (definer)
grant select on public.clientes, public.consentimentos, public.agendamentos, public.historico_status to authenticated;

-- o envelope sobrou com EXECUTE para service_role por default privileges, e ele não agenda
revoke execute on function public.criar_agendamento(uuid, date, time) from service_role;

-- ---------- Políticas ----------
create policy configuracoes_leitura on public.configuracoes for select to anon, authenticated using (true);
create policy configuracoes_admin_altera on public.configuracoes for update to authenticated
  using ((select private.eh_admin())) with check ((select private.eh_admin()));

create policy categorias_leitura on public.categorias_servico for select to anon, authenticated using (true);
create policy categorias_admin on public.categorias_servico for all to authenticated
  using ((select private.eh_admin())) with check ((select private.eh_admin()));

create policy servicos_ativos_publico on public.servicos for select to anon using (ativo);
-- o inativo continua visível para quem o tem no histórico (o join de meus_agendamentos depende disso).
-- A subconsulta passa pela RLS de agendamentos, que não olha servicos: sem ciclo.
create policy servicos_cliente on public.servicos for select to authenticated using (
  ativo or exists (select 1 from public.agendamentos a
                   where a.servico_id = servicos.id and a.cliente_id = (select private.meu_cliente_id())));
create policy servicos_admin on public.servicos for all to authenticated
  using ((select private.eh_admin())) with check ((select private.eh_admin()));

create policy expediente_leitura on public.expediente for select to anon, authenticated using (true);
create policy expediente_admin on public.expediente for all to authenticated
  using ((select private.eh_admin())) with check ((select private.eh_admin()));

-- o motivo do bloqueio é privado: só a admin
create policy bloqueios_admin on public.bloqueios for all to authenticated
  using ((select private.eh_admin())) with check ((select private.eh_admin()));

create policy clientes_propria on public.clientes for select to authenticated using (user_id = (select auth.uid()));
create policy clientes_admin on public.clientes for select to authenticated using ((select private.eh_admin()));

create policy consentimentos_proprios on public.consentimentos for select to authenticated
  using (cliente_id = (select private.meu_cliente_id()));
create policy consentimentos_admin on public.consentimentos for select to authenticated using ((select private.eh_admin()));

create policy agendamentos_proprios on public.agendamentos for select to authenticated
  using (cliente_id = (select private.meu_cliente_id()));
create policy agendamentos_admin on public.agendamentos for select to authenticated using ((select private.eh_admin()));

create policy historico_admin on public.historico_status for select to authenticated using ((select private.eh_admin()));

-- ---------- Views ----------
-- security_invoker: a RLS das tabelas vale para quem consulta.
-- meus_agendamentos filtra a própria ficha também para a admin, que pela RLS veria todos.
create view public.meus_agendamentos with (security_invoker = true) as
  select a.id, s.nome as servico_nome, a.inicio, a.fim, a.status, a.preco_centavos, a.desconto_centavos, a.valor_final_centavos,
         a.inicio - a.prazo_cancelamento_horas * interval '1 hour' as prazo_limite
  from public.agendamentos a
  join public.servicos s on s.id = a.servico_id
  where a.cliente_id = (select private.meu_cliente_id());

create view public.agenda_admin with (security_invoker = true) as
  select a.id, a.inicio, a.fim, a.status, a.origem, a.servico_id, s.nome as servico_nome, a.cliente_id,
         c.nome as cliente_nome, c.celular as cliente_celular, c.email as cliente_email, a.preco_centavos, a.valor_final_centavos
  from public.agendamentos a
  join public.servicos s on s.id = a.servico_id
  join public.clientes c on c.id = a.cliente_id;

create view public.resumo_clientes with (security_invoker = true) as
  select c.id as cliente_id, c.nome, c.email, c.celular, c.origem,
         count(a.id) as total_agendamentos, max(a.inicio) as ultimo_agendamento
  from public.clientes c
  left join public.agendamentos a on a.cliente_id = c.id
  group by c.id;

grant select on public.meus_agendamentos, public.agenda_admin, public.resumo_clientes to authenticated;
