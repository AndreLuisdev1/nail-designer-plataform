-- Redefinir senha: a Edge Function só recebe a conta se a ficha vale e o dono dela não é administradora.
-- security definer porque nem service_role lê private.admins.
create function public.conta_da_ficha_para_redefinir(p_cliente uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select c.user_id from public.clientes c
  where c.id = p_cliente and c.anonimizado_em is null
    and not exists (select 1 from private.admins a where a.user_id = c.user_id)
$$;

revoke execute on function public.conta_da_ficha_para_redefinir(uuid) from public, anon, authenticated;
grant execute on function public.conta_da_ficha_para_redefinir(uuid) to service_role;
