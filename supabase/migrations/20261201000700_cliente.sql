-- Dados e consentimento da cliente (RF-10, RF-16, RNF-05, LGPD). O site só chama os envelopes de public;
-- consentimentos, clientes e agendamentos continuam sem escrita direta.

-- Ficha de quem está logado. Exige sessão não anônima de uma conta que existe e não está banida (anonimizar_conta bane
-- a conta, para o JWT ainda vivo não recriar dados). Só quem pede p_criar (atualizar_meus_dados) cria a ficha que falta:
-- o cadastro automático engole falhas e, sem ficha, criar_agendamento responderia DADOS_INCOMPLETOS para sempre.
-- E-mail só se estiver confirmado. Os demais chamadores, sem ficha, recebem DADOS_INCOMPLETOS (texto igual ao de criar_agendamento).
create function private.ficha_da_sessao(p_criar boolean default false) returns public.clientes
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_uid uuid := (select auth.uid());
  v_ativa boolean;
  v_ficha public.clientes;
begin
  if v_uid is not null and coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') <> 'true' then
    select u.banned_until is null or u.banned_until <= now() into v_ativa from auth.users u where u.id = v_uid;
  end if;
  if not coalesce(v_ativa, false) then
    raise exception using errcode = 'P0001', message = 'NAO_AUTENTICADA',
      detail = 'Entre com o código enviado ao seu e-mail para continuar.';
  end if;

  select * into v_ficha from public.clientes where user_id = v_uid;
  if not found and p_criar then
    insert into public.clientes (user_id, origem, email)
    select u.id, 'cadastro',
           case when u.email_confirmed_at is not null and char_length(u.email) <= 254 and position('@' in u.email) > 1 then u.email end
    from auth.users u where u.id = v_uid
    on conflict (user_id) do nothing;
    select * into v_ficha from public.clientes where user_id = v_uid;
  end if;
  if v_ficha.id is null then
    raise exception using errcode = 'P0001', message = 'DADOS_INCOMPLETOS',
      detail = 'Informe nome e celular com DDD para agendar.';
  end if;
  return v_ficha;
end $$;

create function private.aceitar_termos_vigentes() returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ficha public.clientes := private.ficha_da_sessao();
begin
  -- só grava o documento cujo último aceite não é da versão vigente
  insert into public.consentimentos (cliente_id, tipo, concedido, versao_documento)
  select v_ficha.id, t.tipo, true, t.versao
  from public.configuracoes c
  cross join lateral (values ('termos_uso'::public.tipo_consentimento, c.versao_termos),
                             ('politica_privacidade'::public.tipo_consentimento, c.versao_privacidade)) t(tipo, versao)
  where (select x.concedido and x.versao_documento = t.versao from public.consentimentos x
         where x.cliente_id = v_ficha.id and x.tipo = t.tipo order by x.registrado_em desc, x.id desc limit 1) is not true;
  return true;
end $$;

-- sempre uma linha nova: o histórico prova quando foi concedido e quando foi revogado
create function private.definir_consentimento_promocoes(p_concedido boolean) returns public.consentimentos
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ficha public.clientes := private.ficha_da_sessao();
  v_novo public.consentimentos;
begin
  insert into public.consentimentos (cliente_id, tipo, concedido, versao_documento)
  values (v_ficha.id, 'promocoes_email', coalesce(p_concedido, false), null)
  returning * into v_novo;
  return v_novo;
end $$;

-- o e-mail não muda aqui: vem do Auth, com confirmação (trigger ao_atualizar_email)
create function private.atualizar_meus_dados(p_nome text, p_celular text) returns public.clientes
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ficha public.clientes := private.ficha_da_sessao(true);
  v_nome text := btrim(p_nome);
  v_celular text := regexp_replace(coalesce(p_celular, ''), '[^0-9]', '', 'g');
begin
  if v_nome is null or char_length(v_nome) not between 2 and 80 then
    raise exception using errcode = 'P0001', message = 'NOME_INVALIDO', detail = 'Informe seu nome, com pelo menos 2 letras.';
  end if;
  if char_length(v_celular) in (12, 13) and left(v_celular, 2) = '55' then
    v_celular := substr(v_celular, 3);
  end if;
  if v_celular !~ '^[1-9][0-9]{9,10}$' then
    raise exception using errcode = 'P0001', message = 'CELULAR_INVALIDO',
      detail = 'Digite o celular com DDD, por exemplo 11 91234-5678.';
  end if;
  update public.clientes set nome = v_nome, celular = v_celular where id = v_ficha.id returning * into v_ficha;
  return v_ficha;
end $$;

-- portabilidade (LGPD art. 18): só o que é da própria cliente; pedidos e feedbacks entram nas fatias deles
create function private.exportar_meus_dados() returns jsonb
language sql volatile security definer set search_path = '' as $$
  select jsonb_build_object(
    'cliente', jsonb_build_object('id', c.id, 'nome', c.nome, 'email', c.email, 'celular', c.celular,
                                  'origem', c.origem, 'criado_em', c.criado_em),
    'conta', (select jsonb_build_object('email', u.email, 'email_confirmado_em', u.email_confirmed_at, 'criado_em', u.created_at)
              from auth.users u where u.id = c.user_id),
    'consentimentos', coalesce((select jsonb_agg(jsonb_build_object('tipo', x.tipo, 'concedido', x.concedido,
                                  'versao_documento', x.versao_documento, 'registrado_em', x.registrado_em)
                                order by x.registrado_em, x.id)
                                from public.consentimentos x where x.cliente_id = c.id), '[]'::jsonb),
    'agendamentos', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'servico', s.nome, 'inicio', a.inicio, 'fim', a.fim,
                                  'status', a.status, 'preco_centavos', a.preco_centavos, 'desconto_centavos', a.desconto_centavos,
                                  'valor_final_centavos', a.valor_final_centavos, 'criado_em', a.criado_em)
                                order by a.inicio, a.id)
                              from public.agendamentos a join public.servicos s on s.id = a.servico_id
                              where a.cliente_id = c.id), '[]'::jsonb))
  from private.ficha_da_sessao() c
$$;

-- Exclusão de conta (RF-16), chamada só pela Edge Function com service_role. Mantém a ficha (sem dado pessoal), o histórico
-- de agendamentos passados e os consentimentos (prova do aceite); cancela os futuros.
create function private.anonimizar_conta(p_user_id uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_cliente uuid;
begin
  perform pg_advisory_xact_lock(private.chave_agenda());
  select id into v_cliente from public.clientes where user_id = p_user_id;
  if v_cliente is not null then
    perform set_config('app.motivo_status', 'conta excluída', true);
    update public.agendamentos set status = 'cancelado'
    where cliente_id = v_cliente and status in ('confirmado', 'reagendamento_pendente') and inicio > now();
    perform set_config('app.motivo_status', '', true);
    -- o trigger clientes_desvinculado faz o mesmo ao zerar user_id; aqui o estado final fica explícito
    update public.clientes set nome = null, email = null, celular = null, user_id = null, anonimizado_em = now()
    where id = v_cliente;
  end if;
  -- bane a conta: o JWT ainda vivo não recria ficha nem dados enquanto o Auth não apaga o usuário
  -- data finita de propósito: o GoTrue falha ao ler 'infinity' (500 em GET e DELETE do usuário)
  if p_user_id is not null then
    update auth.users set banned_until = now() + interval '100 years' where id = p_user_id;
  end if;
  return jsonb_build_object('caminhos_imagens', '[]'::jsonb);
end $$;

-- Envelopes públicos: invoker, uma linha.
create function public.aceitar_termos_vigentes() returns boolean
language sql security invoker set search_path = '' as $$ select private.aceitar_termos_vigentes() $$;
create function public.definir_consentimento_promocoes(p_concedido boolean) returns public.consentimentos
language sql security invoker set search_path = '' as $$ select * from private.definir_consentimento_promocoes(p_concedido) $$;
create function public.atualizar_meus_dados(p_nome text, p_celular text) returns public.clientes
language sql security invoker set search_path = '' as $$ select * from private.atualizar_meus_dados(p_nome, p_celular) $$;
create function public.exportar_meus_dados() returns jsonb
language sql security invoker set search_path = '' as $$ select private.exportar_meus_dados() $$;
create function public.anonimizar_conta(p_user_id uuid) returns jsonb
language sql security invoker set search_path = '' as $$ select private.anonimizar_conta(p_user_id) $$;

-- nada de PUBLIC, anon nem service_role onde não precisa (o Supabase concede EXECUTE a eles por default privileges)
revoke execute on function private.ficha_da_sessao(boolean) from public, anon, authenticated, service_role;
revoke execute on function private.aceitar_termos_vigentes() from public, anon, service_role;
revoke execute on function private.definir_consentimento_promocoes(boolean) from public, anon, service_role;
revoke execute on function private.atualizar_meus_dados(text, text) from public, anon, service_role;
revoke execute on function private.exportar_meus_dados() from public, anon, service_role;
revoke execute on function private.anonimizar_conta(uuid) from public, anon, authenticated;
revoke execute on function public.aceitar_termos_vigentes() from public, anon, service_role;
revoke execute on function public.definir_consentimento_promocoes(boolean) from public, anon, service_role;
revoke execute on function public.atualizar_meus_dados(text, text) from public, anon, service_role;
revoke execute on function public.exportar_meus_dados() from public, anon, service_role;
revoke execute on function public.anonimizar_conta(uuid) from public, anon, authenticated;

grant execute on function private.aceitar_termos_vigentes() to authenticated;
grant execute on function private.definir_consentimento_promocoes(boolean) to authenticated;
grant execute on function private.atualizar_meus_dados(text, text) to authenticated;
grant execute on function private.exportar_meus_dados() to authenticated;
grant execute on function public.aceitar_termos_vigentes() to authenticated;
grant execute on function public.definir_consentimento_promocoes(boolean) to authenticated;
grant execute on function public.atualizar_meus_dados(text, text) to authenticated;
grant execute on function public.exportar_meus_dados() to authenticated;

-- service_role não tinha USAGE em private; sem ele o envelope não chega na função
grant usage on schema private to service_role;
grant execute on function private.anonimizar_conta(uuid) to service_role;
grant execute on function public.anonimizar_conta(uuid) to service_role;
