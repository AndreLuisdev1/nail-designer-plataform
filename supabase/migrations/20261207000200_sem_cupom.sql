-- Cupons saíram dos planos (decisão do dono em 07/12/2026): a coluna de limite de tentativas de cupom nunca teve efeito.
alter table public.configuracoes drop column max_tentativas_cupom_hora;
