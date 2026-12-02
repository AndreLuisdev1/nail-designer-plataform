-- SÓ AMBIENTE LOCAL (npm run db:reset): dados de exemplo para desenvolver o front.
-- Espelha frontend/app/data/servicos.ts e agenda-exemplo.ts. Os serviços reais são a Rachel quem cadastra.
-- A linha de configuracoes já vem de uma migração; não entra aqui.

insert into public.categorias_servico (nome, ordem) values
  ('Alongamento', 1),
  ('Esmaltação', 2),
  ('Cuidados', 3);

insert into public.servicos (slug, nome, nome_curto, descricao, duracao_min, preco_centavos, categoria_id, ordem)
select v.slug, v.nome, v.nome_curto, v.descricao, v.duracao_min, v.preco, c.id, v.ordem
from (values
  ('gel', 'Alongamento em gel', 'Gel',
   'Aplicado sobre a unha natural e moldado no formato que você escolher: amendoada, quadrada, bailarina ou stiletto.',
   150, 18000, 'Alongamento', 1),
  ('fibra', 'Alongamento em fibra de vidro', 'Fibra',
   'Fios de fibra sob o gel deixam a unha fina e resistente, com acabamento natural.',
   180, 20000, 'Alongamento', 2),
  ('manutencao', 'Manutenção do alongamento', 'Manutenção',
   'Preenchimento do crescimento e reforço da estrutura, a cada três ou quatro semanas.',
   90, 12000, 'Alongamento', 3),
  ('esmaltacao', 'Esmaltação em gel', 'Esmaltação',
   'Cor que dura sem descascar, na unha natural. Inclui cutilagem.',
   60, 7000, 'Esmaltação', 4),
  ('blindagem', 'Blindagem', 'Blindagem',
   'Camada fina de gel que protege a unha natural enquanto ela cresce.',
   75, 8000, 'Cuidados', 5),
  ('remocao', 'Remoção', 'Remoção',
   'Retirada do alongamento ou do gel sem agredir a unha natural.',
   45, 5000, 'Cuidados', 6)
) as v(slug, nome, nome_curto, descricao, duracao_min, preco, categoria, ordem)
join public.categorias_servico c on c.nome = v.categoria;

-- faixas dos próximos 35 dias (hoje em São Paulo): terça a sexta em dois turnos, sábado em um
insert into public.faixas_atendimento (data, hora_inicio, hora_fim)
select d, t.ini::time, t.fim::time
from (select private.hoje() + g as d from generate_series(0, 34) g) dias
cross join lateral (
  select * from (values (2, '09:00', '12:00'), (2, '13:00', '19:00'), (3, '09:00', '12:00'), (3, '13:00', '19:00'),
                        (4, '09:00', '12:00'), (4, '13:00', '19:00'), (5, '09:00', '12:00'), (5, '13:00', '19:00'),
                        (6, '08:00', '14:00')) v(dow, ini, fim)
  where v.dow = extract(dow from dias.d)) t;
