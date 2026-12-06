-- LGPD (art. 18): historico_status.motivo é texto livre e pode citar nome ou celular. Anonimizada a ficha, saem os motivos
-- escritos à mão; ficam os dois que o próprio sistema grava.
-- security definer: ninguém tem UPDATE no histórico, e a conta apagada no Auth chega aqui pela FK.
create function private.clientes_anonimizada_limpa_historico() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.historico_status h set motivo = null
  from public.agendamentos a
  where a.id = h.agendamento_id and a.cliente_id = new.id
    and h.motivo not in ('conta excluída', 'ficha apagada a pedido');
  return null;
end $$;
revoke execute on function private.clientes_anonimizada_limpa_historico() from public;

-- "after update" sem "of anonimizado_em": na conta apagada no Auth o SET só traz user_id (quem preenche anonimizado_em é
-- o gatilho before), e "of" não dispararia. "after" roda depois dos cancelamentos, já com os motivos deles gravados.
create trigger clientes_anonimizada_limpa_historico after update on public.clientes
  for each row when (old.anonimizado_em is null and new.anonimizado_em is not null)
  execute function private.clientes_anonimizada_limpa_historico();

-- fichas anonimizadas antes deste gatilho
update public.historico_status h set motivo = null
from public.agendamentos a join public.clientes c on c.id = a.cliente_id
where a.id = h.agendamento_id and c.anonimizado_em is not null
  and h.motivo not in ('conta excluída', 'ficha apagada a pedido');
