-- Fotos do mesmo trabalho (a mesma unha, de vários ângulos) abrem juntas no site, em leque. Cada foto nasce no
-- próprio trabalho; o painel junta uma foto a outro trabalho copiando o valor dele. Não há tabela de trabalhos:
-- o trabalho existe enquanto tiver uma foto, e o título do site é o da primeira foto dele na ordem.
alter table public.portfolio_itens add column trabalho uuid not null default gen_random_uuid();
comment on column public.portfolio_itens.trabalho is 'Fotos com o mesmo valor são do mesmo trabalho e aparecem juntas no site.';
