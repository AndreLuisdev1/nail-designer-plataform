begin;
select plan(21);

select testes.criar_usuaria('ana@teste.local', 'Ana Maria Teste', '11987654321');
select testes.criar_usuaria('rachel@teste.local', 'Rachel Admin', '11987654329');
select testes.promover_admin((select id from auth.users where email = 'rachel@teste.local'));

create function pg_temp.uid(p_email text) returns uuid language sql stable as $$ select id from auth.users where email = p_email $$;
grant execute on function pg_temp.uid(text) to public;
create function pg_temp.erro(p_sql text) returns text language plpgsql as $$
declare v_msg text;
begin
  execute p_sql;
  return 'sem erro';
exception when others then
  get stacked diagnostics v_msg = message_text;
  return v_msg;
end $$;
grant execute on function pg_temp.erro(text) to public;

-- ---------- Contato ----------
select is((select count(*) from public.contato), 1::bigint, 'a migração cria a linha única de contato');
select throws_ok($q$insert into public.contato (id, whatsapp, instagram, endereco_linha1, endereco_linha2) values (false, '12999999999', 'x', 'a', 'b')$q$,
  null, null, 'o id da linha de contato só pode ser true');

select testes.como_anon();
select is((select whatsapp from public.contato), '12996579458', 'anon lê o contato');
select is(pg_temp.erro($q$update public.contato set whatsapp = '11999999999'$q$), 'permission denied for table contato', 'anon não altera o contato');
select testes.voltar();

select testes.como(pg_temp.uid('ana@teste.local'));
with u as (update public.contato set instagram = 'invasora' returning 1)
select is((select count(*) from u), 0::bigint, 'cliente comum não altera o contato');
select testes.voltar();

select testes.como(pg_temp.uid('rachel@teste.local'), 'aal2');
with u as (update public.contato set instagram = 'rachel.nova', email = 'oi@exemplo.com' returning 1)
select is((select count(*) from u), 1::bigint, 'admin altera o contato');
select is(pg_temp.erro($q$update public.contato set whatsapp = '+5512999999999'$q$), 'new row for relation "contato" violates check constraint "contato_whatsapp_check"',
  'WhatsApp só aceita DDD + número');
select is(pg_temp.erro($q$update public.contato set instagram = '@com arroba'$q$), 'new row for relation "contato" violates check constraint "contato_instagram_check"',
  'Instagram só aceita o usuário, sem @ nem espaço');
select is(pg_temp.erro($q$update public.contato set email = 'sem-arroba'$q$), 'new row for relation "contato" violates check constraint "contato_email_check"',
  'e-mail sem @ é recusado');
select is(pg_temp.erro($q$delete from public.contato$q$), 'permission denied for table contato', 'ninguém apaga a linha de contato');
select testes.voltar();

-- ---------- Portfólio ----------
select testes.como(pg_temp.uid('rachel@teste.local'), 'aal2');
insert into public.portfolio_itens (id, titulo, imagem_path, ordem) values
  ('b1000000-0000-0000-0000-000000000001', 'Francesinha', '11111111-1111-4111-8111-111111111111.webp', 1),
  ('b1000000-0000-0000-0000-000000000002', 'Rascunho', '22222222-2222-4222-8222-222222222222.webp', 2);
update public.portfolio_itens set ativo = false where titulo = 'Rascunho';
select is(pg_temp.erro($q$insert into public.portfolio_itens (titulo, imagem_path) values ('Ruim', '../etc/passwd')$q$),
  'new row for relation "portfolio_itens" violates check constraint "portfolio_itens_imagem_path_check"', 'o caminho da imagem precisa ser <uuid>.webp ou .jpg');
select is(pg_temp.erro($q$insert into public.portfolio_itens (titulo, imagem_path) values ('Repetida', '11111111-1111-4111-8111-111111111111.webp')$q$),
  'duplicate key value violates unique constraint "portfolio_itens_imagem_path_key"', 'a mesma imagem não entra duas vezes');
select is((select count(*) from public.portfolio_itens), 2::bigint, 'admin vê ativos e ocultos');
select is((select count(distinct trabalho) from public.portfolio_itens), 2::bigint, 'cada foto nasce no próprio trabalho');
select testes.voltar();

select testes.como_anon();
select is((select array_agg(titulo) from public.portfolio_itens), array['Francesinha'], 'anon vê só o que está ativo');
select is(pg_temp.erro($q$insert into public.portfolio_itens (titulo, imagem_path) values ('X', '33333333-3333-4333-8333-333333333333.webp')$q$),
  'permission denied for table portfolio_itens', 'anon não cria item');
select testes.voltar();

select testes.como(pg_temp.uid('ana@teste.local'));
select is(pg_temp.erro($q$insert into public.portfolio_itens (titulo, imagem_path) values ('X', '33333333-3333-4333-8333-333333333333.webp')$q$),
  'new row violates row-level security policy for table "portfolio_itens"', 'cliente comum não cria item');
with d as (delete from public.portfolio_itens returning 1)
select is((select count(*) from d), 0::bigint, 'cliente comum não apaga item');
select testes.voltar();

-- ---------- Storage ----------
select is((select concat_ws('|', public, file_size_limit, allowed_mime_types) from storage.buckets where id = 'portfolio'), 't|1048576|{image/webp,image/jpeg}',
  'bucket portfolio: público, 1 MB, só WebP ou JPEG');
select testes.como(pg_temp.uid('ana@teste.local'));
select is(pg_temp.erro($q$insert into storage.objects (bucket_id, name) values ('portfolio', '33333333-3333-4333-8333-333333333333.webp')$q$),
  'new row violates row-level security policy for table "objects"', 'cliente comum não envia arquivo ao bucket');
select testes.voltar();
select testes.como(pg_temp.uid('rachel@teste.local'), 'aal2');
select is(pg_temp.erro($q$insert into storage.objects (bucket_id, name) values ('portfolio', '33333333-3333-4333-8333-333333333333.webp')$q$),
  'sem erro', 'admin envia arquivo ao bucket');
select testes.voltar();

select * from finish();
rollback;
