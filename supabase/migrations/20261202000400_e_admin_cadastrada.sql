-- O painel precisa saber, já na senha (aal1), se a conta é da administradora: sem isto uma cliente seria levada a ativar
-- um TOTP antes de ouvir "acesso só da administradora". NUNCA é checagem de autorização: RLS e funções seguem em eh_admin().
create function public.e_admin_cadastrada() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from private.admins a where a.user_id = (select auth.uid()))
$$;
revoke execute on function public.e_admin_cadastrada() from public, anon, service_role;
grant execute on function public.e_admin_cadastrada() to authenticated;

-- O limite de 7 dias do painel também vale no servidor: o aal2 só conta se o TOTP foi concluído nos últimos 7 dias
-- (entrada `totp` do amr do JWT, que o refresh preserva); refresh token roubado não mantém a sessão para sempre.
create or replace function private.eh_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt()) ->> 'aal', '') = 'aal2'
     and exists (select 1 from private.admins a where a.user_id = (select auth.uid()))
     and exists (
       select 1 from jsonb_array_elements(coalesce((select auth.jwt()) -> 'amr', '[]'::jsonb)) a
       where a ->> 'method' = 'totp' and (a ->> 'timestamp')::bigint > extract(epoch from now()) - 604800
     )
$$;
