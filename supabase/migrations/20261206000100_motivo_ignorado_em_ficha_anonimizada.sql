create or replace function private.admin_alterar_status(p_agendamento_id uuid, p_status public.status_agendamento, p_motivo text default null)
returns public.agendamentos
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ag public.agendamentos;
begin
  if not (select private.eh_admin()) then
    raise exception using errcode = '42501', message = 'ACESSO_NEGADO', detail = 'Sem permissão para esta ação.';
  end if;
  perform pg_advisory_xact_lock(private.chave_agenda());

  select * into v_ag from public.agendamentos where id = p_agendamento_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'AGENDAMENTO_NAO_ENCONTRADO', detail = 'Não encontramos esse agendamento.';
  end if;

  if not coalesce(
       (v_ag.status = 'confirmado' and p_status in ('cancelado', 'concluido', 'faltou'))
       or (v_ag.status = 'concluido' and p_status in ('faltou', 'confirmado'))
       or (v_ag.status = 'faltou' and p_status in ('concluido', 'confirmado'))
       or (v_ag.status = 'cancelado' and p_status = 'confirmado'), false)
     or (p_status in ('concluido', 'faltou') and now() < v_ag.inicio)
     -- conta excluída (RF-16): reativar traria de volta um horário sem dono; cancelar e fechar o atendimento continuam valendo
     or (p_status = 'confirmado'
         and exists (select 1 from public.clientes c where c.id = v_ag.cliente_id and c.anonimizado_em is not null)) then
    raise exception using errcode = 'P0001', message = 'TRANSICAO_INVALIDA', detail = 'Esse status não pode ser escolhido agora.';
  end if;

  -- o trigger do histórico lê o motivo daqui
  -- LGPD: ficha já anonimizada não recebe texto livre (poderia citar nome ou celular)
  perform set_config('app.motivo_status',
    case when exists (select 1 from public.clientes c where c.id = v_ag.cliente_id and c.anonimizado_em is not null)
      then '' else coalesce(left(p_motivo, 500), '') end, true);
  begin
    update public.agendamentos set status = p_status where id = v_ag.id returning * into v_ag;
  exception when exclusion_violation or unique_violation then
    raise exception using errcode = 'P0001', message = 'HORARIO_INDISPONIVEL',
      detail = 'Esse horário acabou de ser reservado. Escolha outro abaixo.';
  end;
  perform set_config('app.motivo_status', '', true);
  return v_ag;
end $$;
