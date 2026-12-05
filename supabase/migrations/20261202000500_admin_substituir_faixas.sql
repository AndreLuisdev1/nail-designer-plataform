-- "Copiar a semana anterior": troca as faixas de p_de a p_ate numa só transação (tudo ou nada).
-- p_faixas: [{"data":"AAAA-MM-DD","hora_inicio":"HH:MM","hora_fim":"HH:MM"}], todo data entre p_de e p_ate; [] só apaga.
-- Sobreposição, fim antes do início, segundos e campo faltando são barrados pelas constraints de faixas_atendimento.
create function private.admin_substituir_faixas(p_de date, p_ate date, p_faixas jsonb)
returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  if not (select private.eh_admin()) then
    raise exception using errcode = '42501', message = 'ACESSO_NEGADO', detail = 'Sem permissão para esta ação.';
  end if;
  perform pg_advisory_xact_lock(private.chave_agenda());

  if p_de is null or p_ate is null or p_ate < p_de then
    raise exception using errcode = 'P0001', message = 'PERIODO_INVALIDO', detail = 'Escolha um período válido.';
  end if;
  -- definer passa por cima da RLS: a regra "só de hoje em diante" tem de ser conferida aqui
  if p_de < private.hoje() then
    raise exception using errcode = 'P0001', message = 'FAIXA_PASSADA', detail = 'Só dá para mexer em faixas de hoje em diante.';
  end if;
  if jsonb_typeof(p_faixas) is distinct from 'array' then
    raise exception using errcode = 'P0001', message = 'FAIXAS_INVALIDAS', detail = 'Lista de faixas inválida.';
  end if;
  if exists (select 1 from jsonb_array_elements(p_faixas) e where ((e ->> 'data')::date between p_de and p_ate) is not true) then
    raise exception using errcode = 'P0001', message = 'FAIXA_FORA_DO_PERIODO', detail = 'Há uma faixa fora do período escolhido.';
  end if;

  delete from public.faixas_atendimento where data between p_de and p_ate;
  insert into public.faixas_atendimento (data, hora_inicio, hora_fim)
  select (e ->> 'data')::date, (e ->> 'hora_inicio')::time, (e ->> 'hora_fim')::time
  from jsonb_array_elements(p_faixas) e;
end $$;

create function public.admin_substituir_faixas(p_de date, p_ate date, p_faixas jsonb)
returns void
language sql volatile security invoker set search_path = '' as $$
  select private.admin_substituir_faixas(p_de, p_ate, p_faixas)
$$;

revoke execute on function private.admin_substituir_faixas(date, date, jsonb) from public, anon, service_role;
revoke execute on function public.admin_substituir_faixas(date, date, jsonb) from public, anon, service_role;
grant execute on function private.admin_substituir_faixas(date, date, jsonb) to authenticated;
grant execute on function public.admin_substituir_faixas(date, date, jsonb) to authenticated;
