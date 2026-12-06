begin;
select plan(8);

select testes.criar_usuaria('rachel@teste.local', 'Rachel Admin', '11987654329');
select testes.criar_usuaria('ana@teste.local', 'Ana Teste', '11987654321');
select testes.promover_admin((select id from auth.users where email = 'rachel@teste.local'));
insert into public.clientes (id, origem, nome) values ('c1000000-0000-0000-0000-000000000001', 'manual', 'Ficha Manual');
select set_config('teste.ana', (select id::text from auth.users where email = 'ana@teste.local'), true);
select set_config('teste.ana_cli', (select id::text from public.clientes where user_id = current_setting('teste.ana')::uuid), true);
select set_config('teste.rachel_cli', (select c.id::text from public.clientes c join auth.users u on u.id = c.user_id
  where u.email = 'rachel@teste.local'), true);

select ok(not has_function_privilege('anon', 'public.conta_da_ficha_para_redefinir(uuid)', 'execute'), 'anon não executa');
select ok(not has_function_privilege('authenticated', 'public.conta_da_ficha_para_redefinir(uuid)', 'execute'), 'authenticated não executa');

select testes.como_servico();
select is(public.conta_da_ficha_para_redefinir(current_setting('teste.ana_cli')::uuid), current_setting('teste.ana')::uuid, 'cliente com conta');
select is(public.conta_da_ficha_para_redefinir(current_setting('teste.rachel_cli')::uuid), null::uuid, 'administradora não');
select is(public.conta_da_ficha_para_redefinir('c1000000-0000-0000-0000-000000000001'), null::uuid, 'ficha sem conta');
select is(public.conta_da_ficha_para_redefinir('c1000000-0000-0000-0000-0000000000ff'), null::uuid, 'ficha que não existe');
select testes.voltar();

select ok((select prosecdef and proconfig = array['search_path=""'] from pg_proc
  where oid = 'public.conta_da_ficha_para_redefinir(uuid)'::regprocedure), 'security definer com search_path vazio');

-- conta excluída: a ficha fica anonimizada (o banco não aceita ficha anonimizada com user_id)
select private.anonimizar_conta(current_setting('teste.ana')::uuid);
select testes.como_servico();
select is(public.conta_da_ficha_para_redefinir(current_setting('teste.ana_cli')::uuid), null::uuid, 'ficha anonimizada');
select testes.voltar();

select * from finish();
rollback;
