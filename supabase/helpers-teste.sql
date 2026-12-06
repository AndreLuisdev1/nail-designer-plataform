-- Helpers dos testes pgTAP. Existem só no banco local (aplicados por `npm run db:reset`);
-- nunca vão para uma migração nem para produção.
drop schema if exists testes cascade;
create schema testes;
-- os testes trocam de papel (authenticated, anon, service_role) e ainda precisam chamar os helpers
grant usage on schema testes to anon, authenticated, service_role;
-- idem para as funções: toda função criada daqui em diante no schema testes já nasce executável pelos três papéis
alter default privileges in schema testes grant execute on functions to anon, authenticated, service_role;

create function testes.criar_usuaria(
  p_email text,
  p_nome text,
  p_celular text,
  p_aceita_termos boolean default true,
  p_confirmada boolean default true,
  p_metadados jsonb default null
) returns uuid
language plpgsql as $$
declare
  v_id uuid := gen_random_uuid();
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', p_email, '',
    case when p_confirmada then now() end,
    '{"provider":"email","providers":["email"]}'::jsonb,
    coalesce(p_metadados, jsonb_build_object('nome', p_nome, 'celular', p_celular, 'aceite_termos', p_aceita_termos)),
    now(), now()
  );
  return v_id;
end $$;

-- aal2 traz o amr com o TOTP concluído há p_idade_totp (o Auth emite assim; eh_admin() exige no máximo 7 dias)
create function testes.como(p_uid uuid, p_aal text default 'aal1', p_idade_totp interval default '0') returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p_uid, 'role', 'authenticated', 'aal', p_aal,
    'amr', case when p_aal = 'aal2' then json_build_array(json_build_object('method', 'totp',
      'timestamp', floor(extract(epoch from now() - p_idade_totp)))) end)::text, true);
  set local role authenticated;
end $$;

create function testes.como_anon() returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'anon')::text, true);
  set local role anon;
end $$;

create function testes.como_servico() returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
  set local role service_role;
end $$;

create function testes.voltar() returns void
language plpgsql as $$
begin
  reset role;
end $$;

-- Próxima data local de São Paulo com o dia da semana pedido (0 = domingo ... 6 = sábado),
-- a pelo menos p_semanas semanas de hoje.
create function testes.proxima_data(p_dia_semana int, p_semanas int default 1) returns date
language sql stable as $$
  select d::date
  from generate_series(
    (now() at time zone 'America/Sao_Paulo')::date + p_semanas * 7,
    (now() at time zone 'America/Sao_Paulo')::date + p_semanas * 7 + 6,
    interval '1 day'
  ) d
  where extract(dow from d) = p_dia_semana
$$;

-- Admin = linha em private.admins (a tabela nasce na tarefa 7; a função só a consulta ao ser chamada).
create function testes.promover_admin(p_uid uuid) returns void
language plpgsql as $$
begin
  insert into private.admins (user_id) values (p_uid);
end $$;

-- A mesma faixa em cada dia de p_de a p_ate (inclusive).
create function testes.faixas(p_de date, p_ate date, p_inicio time, p_fim time) returns void
language sql as $$
  insert into public.faixas_atendimento (data, hora_inicio, hora_fim)
  select p_de + g, p_inicio, p_fim from generate_series(0, p_ate - p_de) g
$$;
