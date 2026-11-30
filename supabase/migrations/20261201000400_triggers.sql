-- ---------- atualizado_em ----------
create function private.carimbar_atualizado_em() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.atualizado_em := now();
  return new;
end $$;

create trigger configuracoes_atualizado_em before update on public.configuracoes
  for each row execute function private.carimbar_atualizado_em();
create trigger servicos_atualizado_em before update on public.servicos
  for each row execute function private.carimbar_atualizado_em();
create trigger clientes_atualizado_em before update on public.clientes
  for each row execute function private.carimbar_atualizado_em();
create trigger agendamentos_atualizado_em before update on public.agendamentos
  for each row execute function private.carimbar_atualizado_em();

-- ---------- agendamentos ----------
-- timestamptz + interval é STABLE, por isso fim e fim_com_intervalo não podem ser colunas geradas
create function private.agendamentos_derivados() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.grupo_id := coalesce(new.grupo_id, new.id);
  new.fim := new.inicio + new.duracao_min * interval '1 minute';
  new.fim_com_intervalo := new.fim + new.intervalo_min * interval '1 minute';
  return new;
end $$;

create trigger agendamentos_derivados before insert or update on public.agendamentos
  for each row execute function private.agendamentos_derivados();

-- definer: quem muda o status nem sempre pode escrever no histórico
create function private.agendamentos_historico() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.status = new.status then
    return null;
  end if;
  insert into public.historico_status (agendamento_id, status_anterior, status_novo, alterado_por, motivo)
  values (
    new.id,
    case when tg_op = 'UPDATE' then old.status end,
    new.status,
    auth.uid(),
    left(nullif(current_setting('app.motivo_status', true), ''), 500)
  );
  return null;
end $$;
revoke execute on function private.agendamentos_historico() from public;

create trigger agendamentos_historico after insert or update of status on public.agendamentos
  for each row execute function private.agendamentos_historico();

-- ---------- clientes ----------
-- rede de segurança: conta apagada direto no painel do Auth (FK set null) anonimiza a ficha
create function private.clientes_desvinculado() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.nome := null;
  new.email := null;
  new.celular := null;
  new.anonimizado_em := now();
  return new;
end $$;

create trigger clientes_desvinculado before update of user_id on public.clientes
  for each row when (old.user_id is not null and new.user_id is null)
  execute function private.clientes_desvinculado();

-- ---------- auth.users ----------
-- raw_user_meta_data é controlado por quem se cadastra: lê só 4 chaves, sanea tudo e nunca derruba o cadastro.
create function private.ao_criar_usuario() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_nome text;
  v_celular text;
  v_email text;
  v_cliente uuid;
begin
  if coalesce(new.is_anonymous, false) then
    return new;
  end if;

  begin
    if jsonb_typeof(v_meta -> 'nome') = 'string' then
      v_nome := left(btrim(v_meta ->> 'nome'), 80);
      if char_length(btrim(v_nome)) < 2 then v_nome := null; end if;
    end if;

    if jsonb_typeof(v_meta -> 'celular') = 'string' then
      v_celular := regexp_replace(v_meta ->> 'celular', '[^0-9]', '', 'g');
      if char_length(v_celular) in (12, 13) and left(v_celular, 2) = '55' then
        v_celular := substr(v_celular, 3);
      end if;
      if v_celular !~ '^[1-9][0-9]{9,10}$' then v_celular := null; end if;
    end if;

    if new.email_confirmed_at is not null and char_length(new.email) <= 254 and position('@' in new.email) > 1 then
      v_email := new.email;
    end if;

    insert into public.clientes (user_id, origem, nome, email, celular)
    values (new.id, 'cadastro', v_nome, v_email, v_celular)
    returning id into v_cliente;
  exception when others then
    raise warning 'ao_criar_usuario: ficha não criada (sqlstate %)', sqlstate; -- sem dado pessoal no log
    return new;
  end;

  -- bloco à parte: falha no aceite não desfaz a ficha
  begin
    if v_meta -> 'aceite_termos' = 'true'::jsonb then
      insert into public.consentimentos (cliente_id, tipo, concedido, versao_documento)
      select v_cliente, 'termos_uso'::public.tipo_consentimento, true, versao_termos from public.configuracoes
      union all
      select v_cliente, 'politica_privacidade'::public.tipo_consentimento, true, versao_privacidade from public.configuracoes;
    end if;
    if v_meta -> 'aceite_promocoes' = 'true'::jsonb then
      insert into public.consentimentos (cliente_id, tipo, concedido, versao_documento)
      values (v_cliente, 'promocoes_email', true, null);
    end if;
  exception when others then
    raise warning 'ao_criar_usuario: aceites não gravados (sqlstate %)', sqlstate;
  end;

  return new;
end $$;
revoke execute on function private.ao_criar_usuario() from public;

create trigger ao_criar_usuario after insert on auth.users
  for each row execute function private.ao_criar_usuario();

create function private.ao_atualizar_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.clientes set email = new.email where user_id = new.id and email is distinct from new.email;
  return null;
exception when others then
  raise warning 'ao_atualizar_email: e-mail não copiado (sqlstate %)', sqlstate;
  return null;
end $$;
revoke execute on function private.ao_atualizar_email() from public;

create trigger ao_atualizar_email after update of email, email_confirmed_at on auth.users
  for each row when (new.email_confirmed_at is not null
    and (old.email is distinct from new.email or old.email_confirmed_at is distinct from new.email_confirmed_at))
  execute function private.ao_atualizar_email();
