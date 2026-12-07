-- Feedback da cliente depois do atendimento (RF-15, RF-03, RF-28). Nota, comentário e autorização para publicar.
-- Imagens ficam para quando existir o Storage. O feedback só vai ao site depois que a Rachel aprova.

create type public.feedback_status as enum ('pendente', 'aprovado', 'oculto');

create table public.feedbacks (
  id uuid primary key default gen_random_uuid(),
  agendamento_id uuid not null unique references public.agendamentos (id) on delete restrict,
  cliente_id uuid not null references public.clientes (id) on delete restrict,
  nota smallint not null check (nota between 1 and 5),
  comentario text check (comentario is null or char_length(comentario) between 1 and 500),
  autoriza_publicacao boolean not null,
  nome_exibicao text check (nome_exibicao is null or char_length(nome_exibicao) between 1 and 20), -- só o primeiro nome (RF-03)
  status public.feedback_status not null default 'pendente',
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
comment on table public.feedbacks is 'Um feedback por atendimento concluído (unique em agendamento_id). Só a cliente cria (enviar_feedback); só a admin muda o status. O site público lê por feedbacks_publicados().';
alter table public.feedbacks enable row level security;
create index feedbacks_status_criado on public.feedbacks (status, criado_em desc);

create trigger feedbacks_atualizado_em before update on public.feedbacks
  for each row execute function private.carimbar_atualizado_em();

grant select on public.feedbacks to authenticated;
create policy feedbacks_proprios on public.feedbacks for select to authenticated
  using (cliente_id = (select private.meu_cliente_id()));
create policy feedbacks_admin on public.feedbacks for select to authenticated using ((select private.eh_admin()));

-- Conta excluída (RF-16): o comentário e o nome saem e o feedback some do site. A nota fica, sem identificação.
create function private.clientes_anonimizada_limpa_feedbacks() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.feedbacks set comentario = null, nome_exibicao = null, status = 'oculto' where cliente_id = new.id;
  return null;
end $$;
revoke execute on function private.clientes_anonimizada_limpa_feedbacks() from public;
create trigger clientes_anonimizada_limpa_feedbacks after update on public.clientes
  for each row when (old.anonimizado_em is null and new.anonimizado_em is not null)
  execute function private.clientes_anonimizada_limpa_feedbacks();

-- ---------- Cliente envia ----------
create function private.enviar_feedback(p_agendamento_id uuid, p_nota integer, p_comentario text, p_autoriza boolean)
returns public.feedbacks
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ficha public.clientes := private.ficha_da_sessao();
  v_ag public.agendamentos;
  v_comentario text := nullif(btrim(p_comentario), '');
  v_autoriza boolean := coalesce(p_autoriza, false);
  v_novo public.feedbacks;
begin
  select * into v_ag from public.agendamentos where id = p_agendamento_id and cliente_id = v_ficha.id;
  if not found or v_ag.status <> 'concluido' then
    raise exception using errcode = 'P0001', message = 'FEEDBACK_NAO_PERMITIDO',
      detail = 'Só dá para avaliar um atendimento seu que já foi concluído.';
  end if;
  if p_nota is null or p_nota not between 1 and 5 then
    raise exception using errcode = 'P0001', message = 'NOTA_INVALIDA', detail = 'Escolha uma nota de 1 a 5.';
  end if;
  if char_length(v_comentario) > 500 then
    raise exception using errcode = 'P0001', message = 'COMENTARIO_LONGO', detail = 'O comentário pode ter até 500 caracteres.';
  end if;
  begin
    insert into public.feedbacks (agendamento_id, cliente_id, nota, comentario, autoriza_publicacao, nome_exibicao)
    values (v_ag.id, v_ficha.id, p_nota, v_comentario, v_autoriza,
            case when v_autoriza then coalesce(nullif(left(split_part(btrim(v_ficha.nome), ' ', 1), 20), ''), 'Cliente') end)
    returning * into v_novo;
  exception when unique_violation then
    raise exception using errcode = 'P0001', message = 'FEEDBACK_JA_ENVIADO', detail = 'Você já avaliou este atendimento.';
  end;
  return v_novo;
end $$;

create function public.enviar_feedback(p_agendamento_id uuid, p_nota integer, p_comentario text, p_autoriza boolean)
returns public.feedbacks
language sql volatile security invoker set search_path = '' as $$ select * from private.enviar_feedback(p_agendamento_id, p_nota, p_comentario, p_autoriza) $$;

-- ---------- Admin modera ----------
create function private.admin_moderar_feedback(p_id uuid, p_status public.feedback_status) returns public.feedbacks
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_f public.feedbacks;
begin
  if not (select private.eh_admin()) then
    raise exception using errcode = '42501', message = 'ACESSO_NEGADO', detail = 'Sem permissão para esta ação.';
  end if;
  select * into v_f from public.feedbacks where id = p_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'FEEDBACK_NAO_ENCONTRADO', detail = 'Não encontramos esse feedback.';
  end if;
  -- sem autorização da cliente (ou depois da exclusão da conta) não há como publicar
  if p_status = 'aprovado' and (not v_f.autoriza_publicacao or v_f.nome_exibicao is null) then
    raise exception using errcode = 'P0001', message = 'SEM_AUTORIZACAO', detail = 'A cliente não autorizou a publicação.';
  end if;
  update public.feedbacks set status = p_status where id = p_id returning * into v_f;
  return v_f;
end $$;

create function public.admin_moderar_feedback(p_id uuid, p_status public.feedback_status) returns public.feedbacks
language sql volatile security invoker set search_path = '' as $$ select * from private.admin_moderar_feedback(p_id, p_status) $$;

create view public.feedbacks_admin with (security_invoker = true) as
  select f.id, f.criado_em, f.status, f.nota, f.comentario, f.autoriza_publicacao, f.nome_exibicao,
         c.nome as cliente_nome, s.nome as servico_nome, a.inicio
  from public.feedbacks f
  join public.agendamentos a on a.id = f.agendamento_id
  join public.servicos s on s.id = a.servico_id
  join public.clientes c on c.id = f.cliente_id;
grant select on public.feedbacks_admin to authenticated;

-- ---------- Site público ----------
-- Sem acesso direto à tabela: o anon só alcança o que está aprovado, autorizado e com primeiro nome.
create function private.feedbacks_publicados_impl()
returns table (id uuid, nota smallint, comentario text, nome_exibicao text, criado_em timestamptz)
language sql stable security definer set search_path = '' as $$
  select f.id, f.nota, f.comentario, f.nome_exibicao, f.criado_em
  from public.feedbacks f
  where f.status = 'aprovado' and f.autoriza_publicacao and f.nome_exibicao is not null
  order by f.criado_em desc
  limit 12
$$;
create function public.feedbacks_publicados()
returns table (id uuid, nota smallint, comentario text, nome_exibicao text, criado_em timestamptz)
language sql stable security invoker set search_path = '' as $$ select * from private.feedbacks_publicados_impl() $$;

-- ---------- "Meus agendamentos" sabe se já foi avaliado; a portabilidade leva os feedbacks ----------
create or replace view public.meus_agendamentos with (security_invoker = true) as
  select a.id, s.nome as servico_nome, a.inicio, a.fim, a.status, a.preco_centavos, a.desconto_centavos, a.valor_final_centavos,
         a.inicio - a.prazo_cancelamento_horas * interval '1 hour' as prazo_limite,
         exists (select 1 from public.feedbacks f where f.agendamento_id = a.id) as avaliado
  from public.agendamentos a
  join public.servicos s on s.id = a.servico_id
  where a.cliente_id = (select private.meu_cliente_id());

create or replace function private.exportar_meus_dados() returns jsonb
language sql volatile security definer set search_path = '' as $$
  select jsonb_build_object(
    'cliente', jsonb_build_object('id', c.id, 'nome', c.nome, 'email', c.email, 'celular', c.celular,
                                  'origem', c.origem, 'criado_em', c.criado_em),
    'conta', (select jsonb_build_object('email', u.email, 'email_confirmado_em', u.email_confirmed_at, 'criado_em', u.created_at)
              from auth.users u where u.id = c.user_id),
    'consentimentos', coalesce((select jsonb_agg(jsonb_build_object('tipo', x.tipo, 'concedido', x.concedido,
                                  'versao_documento', x.versao_documento, 'registrado_em', x.registrado_em)
                                order by x.registrado_em, x.id)
                                from public.consentimentos x where x.cliente_id = c.id), '[]'::jsonb),
    'agendamentos', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'servico', s.nome, 'inicio', a.inicio, 'fim', a.fim,
                                  'status', a.status, 'preco_centavos', a.preco_centavos, 'desconto_centavos', a.desconto_centavos,
                                  'valor_final_centavos', a.valor_final_centavos, 'criado_em', a.criado_em)
                                order by a.inicio, a.id)
                              from public.agendamentos a join public.servicos s on s.id = a.servico_id
                              where a.cliente_id = c.id), '[]'::jsonb),
    'feedbacks', coalesce((select jsonb_agg(jsonb_build_object('agendamento_id', f.agendamento_id, 'nota', f.nota,
                                  'comentario', f.comentario, 'autoriza_publicacao', f.autoriza_publicacao, 'status', f.status,
                                  'criado_em', f.criado_em)
                                order by f.criado_em, f.id)
                              from public.feedbacks f where f.cliente_id = c.id), '[]'::jsonb))
  from private.ficha_da_sessao() c
$$;

-- ---------- Permissões ----------
revoke execute on function private.enviar_feedback(uuid, integer, text, boolean) from public, anon, service_role;
revoke execute on function public.enviar_feedback(uuid, integer, text, boolean) from public, anon, service_role;
revoke execute on function private.admin_moderar_feedback(uuid, public.feedback_status) from public, anon, service_role;
revoke execute on function public.admin_moderar_feedback(uuid, public.feedback_status) from public, anon, service_role;
revoke execute on function private.feedbacks_publicados_impl() from public, service_role;
revoke execute on function public.feedbacks_publicados() from public, service_role;

grant execute on function private.enviar_feedback(uuid, integer, text, boolean) to authenticated;
grant execute on function public.enviar_feedback(uuid, integer, text, boolean) to authenticated;
grant execute on function private.admin_moderar_feedback(uuid, public.feedback_status) to authenticated;
grant execute on function public.admin_moderar_feedback(uuid, public.feedback_status) to authenticated;
grant execute on function private.feedbacks_publicados_impl() to anon, authenticated;
grant execute on function public.feedbacks_publicados() to anon, authenticated;
