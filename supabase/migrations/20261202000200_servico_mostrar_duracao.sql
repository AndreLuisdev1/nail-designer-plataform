-- A Rachel escolhe, serviço a serviço, se a duração aparece para a cliente; a agenda continua usando duracao_min.
alter table public.servicos add column mostrar_duracao boolean not null default true;

-- O painel pergunta se a sessão é de admin (linha em private.admins + aal2) sem expor private ao site.
create function public.sou_admin() returns boolean
language sql stable security invoker set search_path = '' as $$ select private.eh_admin() $$;

revoke execute on function public.sou_admin() from public, anon, service_role;
grant execute on function public.sou_admin() to authenticated;
