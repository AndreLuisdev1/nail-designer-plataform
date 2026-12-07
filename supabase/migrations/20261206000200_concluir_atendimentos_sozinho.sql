-- Atendimento que já terminou deixa de ficar "confirmado": vira "concluido" sozinho, a cada 10 minutos.
-- A Rachel continua podendo trocar para "faltou" (concluido <-> faltou já é permitido em admin_alterar_status).
-- Quem muda é o sistema, não uma pessoa: alterado_por fica nulo no histórico e o motivo é fixo.

create extension if not exists pg_cron with schema pg_catalog;

create function private.concluir_atendimentos_passados() returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_n integer;
begin
  perform pg_advisory_xact_lock(private.chave_agenda());
  perform set_config('app.motivo_status', 'atendimento concluído automaticamente', true);
  update public.agendamentos set status = 'concluido' where status = 'confirmado' and fim <= now();
  get diagnostics v_n = row_count;
  perform set_config('app.motivo_status', '', true);
  return v_n;
end $$;
revoke execute on function private.concluir_atendimentos_passados() from public, anon, authenticated, service_role;

select cron.schedule('concluir-atendimentos', '*/10 * * * *', 'select private.concluir_atendimentos_passados()');
