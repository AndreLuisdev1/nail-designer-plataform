-- Anonimiza a ficha manual a pedido da cliente (LGPD, art. 18): cancela as reservas futuras e apaga os dados pessoais.
-- A ficha com conta é da própria cliente (excluir_minha_conta); o passado fica, sem nome, para o histórico financeiro.
create function private.admin_anonimizar_ficha_manual(p_cliente_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_cli public.clientes;
begin
  if not (select private.eh_admin()) then
    raise exception using errcode = '42501', message = 'ACESSO_NEGADO', detail = 'Sem permissão para esta ação.';
  end if;
  perform pg_advisory_xact_lock(private.chave_agenda());

  select * into v_cli from public.clientes where id = p_cliente_id and anonimizado_em is null for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'CLIENTE_NAO_ENCONTRADO', detail = 'Não encontramos essa cliente.';
  end if;
  if v_cli.user_id is not null then
    raise exception using errcode = 'P0001', message = 'FICHA_COM_CONTA', detail = 'Esta cliente tem conta e só ela exclui os próprios dados.';
  end if;

  -- o trigger do histórico lê o motivo daqui
  perform set_config('app.motivo_status', 'ficha apagada a pedido', true);
  update public.agendamentos set status = 'cancelado'
  where cliente_id = v_cli.id and status in ('confirmado', 'reagendamento_pendente') and inicio > now();
  perform set_config('app.motivo_status', '', true);

  update public.clientes set nome = null, email = null, celular = null, anonimizado_em = now() where id = v_cli.id;
end $$;

create function public.admin_anonimizar_ficha_manual(p_cliente_id uuid) returns void
language sql security invoker set search_path = '' as $$ select private.admin_anonimizar_ficha_manual(p_cliente_id) $$;

revoke execute on function private.admin_anonimizar_ficha_manual(uuid) from public, anon, service_role;
revoke execute on function public.admin_anonimizar_ficha_manual(uuid) from public, anon, service_role;
grant execute on function private.admin_anonimizar_ficha_manual(uuid) to authenticated;
grant execute on function public.admin_anonimizar_ficha_manual(uuid) to authenticated;
