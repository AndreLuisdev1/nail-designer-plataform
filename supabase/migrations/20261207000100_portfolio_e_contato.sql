-- Portfólio e dados de contato editáveis pelo painel. As fotos ficam no Storage (bucket público "portfolio");
-- o painel recorta no navegador e envia a imagem já pronta (WebP, ou JPEG onde o navegador não gera WebP), então o banco só guarda o caminho.

-- ---------- Portfólio ----------
create table public.portfolio_itens (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 1 and 80),
  descricao text check (descricao is null or char_length(descricao) between 1 and 300),
  imagem_path text not null unique check (imagem_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(webp|jpg)$'),
  ordem integer not null default 0,
  ativo boolean not null default true,
  autorizacao_confirmada_em timestamptz not null default now(), -- o painel só cria o item depois de a Rachel confirmar que a cliente autorizou
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
comment on table public.portfolio_itens is 'Fotos de trabalhos da Rachel. O arquivo está no bucket "portfolio" do Storage, no caminho imagem_path. Leitura pública do que está ativo; escrita só da administradora.';
alter table public.portfolio_itens enable row level security;
create index portfolio_itens_ordem on public.portfolio_itens (ordem, criado_em);
create trigger portfolio_itens_atualizado_em before update on public.portfolio_itens
  for each row execute function private.carimbar_atualizado_em();

grant select on public.portfolio_itens to anon;
grant select, insert, update, delete on public.portfolio_itens to authenticated;
create policy portfolio_publico on public.portfolio_itens for select to anon, authenticated using (ativo);
create policy portfolio_admin on public.portfolio_itens for all to authenticated
  using ((select private.eh_admin())) with check ((select private.eh_admin()));

-- ---------- Contato ----------
-- Uma linha só (id é sempre true). A Rachel edita; o site lê. Valores iniciais: os que já estavam publicados no site.
create table public.contato (
  id boolean primary key default true check (id),
  whatsapp text not null check (whatsapp ~ '^[1-9][0-9]{9,10}$'), -- DDD + número, sem +55 (igual ao celular das clientes)
  instagram text not null check (instagram ~ '^[A-Za-z0-9._]{1,30}$'), -- só o usuário, sem @
  email text check (email is null or (char_length(email) <= 254 and email ~ '^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]{2,}$')),
  endereco_linha1 text not null check (char_length(endereco_linha1) between 1 and 120),
  endereco_linha2 text not null check (char_length(endereco_linha2) between 1 and 120),
  observacao text check (observacao is null or char_length(observacao) between 1 and 160),
  atualizado_em timestamptz not null default now()
);
comment on table public.contato is 'Dados de contato exibidos no site (WhatsApp, Instagram, e-mail, endereço). Linha única, só UPDATE pela administradora.';
alter table public.contato enable row level security;
insert into public.contato (whatsapp, instagram, email, endereco_linha1, endereco_linha2, observacao)
values ('12996579458', 'rachelferreira.nails', null, 'Rua José Bonifácio, 422', 'Jardim Rafael, Caçapava – SP', 'Atendimento só com hora marcada.');
create trigger contato_atualizado_em before update on public.contato
  for each row execute function private.carimbar_atualizado_em();

grant select on public.contato to anon, authenticated;
grant update (whatsapp, instagram, email, endereco_linha1, endereco_linha2, observacao) on public.contato to authenticated;
create policy contato_leitura on public.contato for select to anon, authenticated using (true);
create policy contato_admin_altera on public.contato for update to authenticated
  using ((select private.eh_admin())) with check ((select private.eh_admin()));

-- ---------- Storage ----------
-- Bucket público: a foto é servida por endereço direto, sem sessão. 1 MB e só WebP ou JPEG (o painel converte antes de enviar).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio', 'portfolio', true, 1048576, array['image/webp', 'image/jpeg'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
create policy portfolio_arquivos_admin on storage.objects for all to authenticated
  using (bucket_id = 'portfolio' and (select private.eh_admin()))
  with check (bucket_id = 'portfolio' and (select private.eh_admin()));
