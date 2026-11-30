-- RPCs da administradora (RF-23, RF-27). Cada função de private confere private.eh_admin() (linha em private.admins + aal2)
-- antes de qualquer coisa, então tirar a linha corta o acesso na hora. A admin passa por cima de expediente, antecedência e
-- bloqueio (por isso nada aqui usa slots_livres), nunca da sobreposição: a EXCLUDE de agendamentos barra.

-- Valida e normaliza os dados de uma ficha manual (mesmas regras de atualizar_meus_dados). Celular e e-mail são opcionais:
-- em branco vira NULL. Só as funções abaixo a chamam.
create function private.validar_ficha_manual(p_nome text, p_celular text, p_email text)
returns table (nome text, celular text, email text)
language plpgsql set search_path = '' as $$
begin
  nome := btrim(p_nome);
  if nome is null or char_length(nome) not between 2 and 80 then
    raise exception using errcode = 'P0001', message = 'NOME_INVALIDO', detail = 'Informe o nome, com pelo menos 2 letras.';
  end if;
  if nullif(btrim(p_celular), '') is not null then
    celular := regexp_replace(p_celular, '[^0-9]', '', 'g');
    if char_length(celular) in (12, 13) and left(celular, 2) = '55' then
      celular := substr(celular, 3);
    end if;
    if celular !~ '^[1-9][0-9]{9,10}$' then
      raise exception using errcode = 'P0001', message = 'CELULAR_INVALIDO',
        detail = 'Digite o celular com DDD, por exemplo 11 91234-5678.';
    end if;
  end if;
  email := nullif(btrim(p_email), '');
  if email is not null and not (char_length(email) <= 254 and position('@' in email) > 1) then
    raise exception using errcode = 'P0001', message = 'EMAIL_INVALIDO',
      detail = 'Digite um e-mail válido, por exemplo ana@exemplo.com.';
  end if;
  return next;
end $$;

-- Cliente existente (p_cliente_id) ou ficha manual nova (p_nome; celular e e-mail opcionais). Se o INSERT do agendamento falhar,
-- a chamada inteira é desfeita: a ficha nova não fica órfã.
create function private.admin_criar_agendamento(p_servico_id uuid, p_data date, p_hora time, p_cliente_id uuid default null,
                                                p_nome text default null, p_celular text default null, p_email text default null,
                                                p_preco_centavos int default null)
returns public.agendamentos
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_cfg public.configuracoes;
  v_servico public.servicos;
  v_cliente uuid;
  v_ficha record;
  v_novo public.agendamentos;
begin
  if not (select private.eh_admin()) then
    raise exception using errcode = '42501', message = 'ACESSO_NEGADO', detail = 'Sem permissão para esta ação.';
  end if;
  perform pg_advisory_xact_lock(private.chave_agenda());
  select * into v_cfg from public.configuracoes;

  -- o serviço tem de estar ativo: a admin também não agenda serviço desativado
  select * into v_servico from public.servicos where id = p_servico_id and ativo;
  if not found then
    raise exception using errcode = 'P0001', message = 'SERVICO_INDISPONIVEL', detail = 'Esse serviço não está disponível. Escolha outro.';
  end if;

  -- passado ou fora da grade vale; segundos, não
  if p_data is null or p_hora is null or extract(second from p_hora) <> 0 then
    raise exception using errcode = 'P0001', message = 'HORARIO_INDISPONIVEL',
      detail = 'Esse horário acabou de ser reservado. Escolha outro abaixo.';
  end if;

  if p_preco_centavos is not null and p_preco_centavos not between 0 and 10000000 then
    raise exception using errcode = 'P0001', message = 'PRECO_INVALIDO', detail = 'Informe um valor entre R$ 0 e R$ 100.000.';
  end if;

  if p_cliente_id is not null then
    if p_nome is not null or p_celular is not null or p_email is not null then
      raise exception using errcode = 'P0001', message = 'CLIENTE_AMBIGUO',
        detail = 'Informe a cliente cadastrada ou o nome de uma nova, não os dois.';
    end if;
    select id into v_cliente from public.clientes where id = p_cliente_id and anonimizado_em is null;
    if not found then
      raise exception using errcode = 'P0001', message = 'CLIENTE_NAO_ENCONTRADO', detail = 'Não encontramos essa cliente.';
    end if;
  else
    select * into v_ficha from private.validar_ficha_manual(p_nome, p_celular, p_email);
    insert into public.clientes (origem, nome, celular, email) values ('manual', v_ficha.nome, v_ficha.celular, v_ficha.email)
    returning id into v_cliente;
  end if;

  -- fotografia de duração, intervalo e prazo (RF-20); o preço combinado substitui o do serviço
  begin
    insert into public.agendamentos (cliente_id, servico_id, inicio, duracao_min, intervalo_min, status, origem,
                                     preco_centavos, prazo_cancelamento_horas, criado_por)
    values (v_cliente, v_servico.id, (p_data + p_hora) at time zone private.fuso(), v_servico.duracao_min, v_cfg.intervalo_min,
            'confirmado', 'manual', coalesce(p_preco_centavos, v_servico.preco_centavos), v_cfg.prazo_cancelamento_horas,
            (select auth.uid()))
    returning * into v_novo;
  exception when exclusion_violation then
    raise exception using errcode = 'P0001', message = 'HORARIO_INDISPONIVEL',
      detail = 'Esse horário acabou de ser reservado. Escolha outro abaixo.';
  end;
  return v_novo;
end $$;

-- Transições desta fatia: confirmado para cancelado, concluido ou faltou; concluido e faltou entre si e de volta a confirmado;
-- cancelado de volta a confirmado (só se o horário continua livre: a EXCLUDE barra). Reagendamento e recusa ficam para a fatia deles.
create function private.admin_alterar_status(p_agendamento_id uuid, p_status public.status_agendamento, p_motivo text default null)
returns public.agendamentos
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ag public.agendamentos;
begin
  if not (select private.eh_admin()) then
    raise exception using errcode = '42501', message = 'ACESSO_NEGADO', detail = 'Sem permissão para esta ação.';
  end if;
  perform pg_advisory_xact_lock(private.chave_agenda());

  select * into v_ag from public.agendamentos where id = p_agendamento_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'AGENDAMENTO_NAO_ENCONTRADO', detail = 'Não encontramos esse agendamento.';
  end if;

  if not coalesce(
       (v_ag.status = 'confirmado' and p_status in ('cancelado', 'concluido', 'faltou'))
       or (v_ag.status = 'concluido' and p_status in ('faltou', 'confirmado'))
       or (v_ag.status = 'faltou' and p_status in ('concluido', 'confirmado'))
       or (v_ag.status = 'cancelado' and p_status = 'confirmado'), false)
     or (p_status in ('concluido', 'faltou') and now() < v_ag.inicio)
     -- conta excluída (RF-16): reativar traria de volta um horário sem dono; cancelar e fechar o atendimento continuam valendo
     or (p_status = 'confirmado'
         and exists (select 1 from public.clientes c where c.id = v_ag.cliente_id and c.anonimizado_em is not null)) then
    raise exception using errcode = 'P0001', message = 'TRANSICAO_INVALIDA', detail = 'Esse status não pode ser escolhido agora.';
  end if;

  -- o trigger do histórico lê o motivo daqui
  perform set_config('app.motivo_status', coalesce(left(p_motivo, 500), ''), true);
  begin
    update public.agendamentos set status = p_status where id = v_ag.id returning * into v_ag;
  exception when exclusion_violation or unique_violation then
    raise exception using errcode = 'P0001', message = 'HORARIO_INDISPONIVEL',
      detail = 'Esse horário acabou de ser reservado. Escolha outro abaixo.';
  end;
  perform set_config('app.motivo_status', '', true);
  return v_ag;
end $$;

-- Só fichas manuais: a ficha com conta é da própria cliente (atualizar_meus_dados).
create function private.admin_atualizar_cliente_manual(p_cliente_id uuid, p_nome text, p_celular text, p_email text)
returns public.clientes
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_cli public.clientes;
  v_ficha record;
begin
  if not (select private.eh_admin()) then
    raise exception using errcode = '42501', message = 'ACESSO_NEGADO', detail = 'Sem permissão para esta ação.';
  end if;
  perform pg_advisory_xact_lock(private.chave_agenda());

  select * into v_cli from public.clientes where id = p_cliente_id and anonimizado_em is null for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'CLIENTE_NAO_ENCONTRADO', detail = 'Não encontramos essa cliente.';
  end if;
  if v_cli.origem <> 'manual' then
    raise exception using errcode = 'P0001', message = 'FICHA_COM_CONTA', detail = 'Esta cliente tem conta e só ela altera os próprios dados.';
  end if;

  select * into v_ficha from private.validar_ficha_manual(p_nome, p_celular, p_email);
  update public.clientes set nome = v_ficha.nome, celular = v_ficha.celular, email = v_ficha.email
  where id = v_cli.id returning * into v_cli;
  return v_cli;
end $$;

-- Junta a ficha manual na conta criada depois: move os agendamentos e apaga a ficha manual. Nunca automático por e-mail.
create function private.admin_vincular_cliente(p_cliente_manual_id uuid, p_cliente_conta_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_manual public.clientes;
  v_conta public.clientes;
begin
  if not (select private.eh_admin()) then
    raise exception using errcode = '42501', message = 'ACESSO_NEGADO', detail = 'Sem permissão para esta ação.';
  end if;
  perform pg_advisory_xact_lock(private.chave_agenda());

  select * into v_manual from public.clientes where id = p_cliente_manual_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'CLIENTE_NAO_ENCONTRADO', detail = 'Não encontramos essa cliente.';
  end if;
  select * into v_conta from public.clientes where id = p_cliente_conta_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'CLIENTE_NAO_ENCONTRADO', detail = 'Não encontramos essa cliente.';
  end if;

  if v_manual.origem <> 'manual' or v_manual.anonimizado_em is not null
     or v_conta.origem <> 'cadastro' or v_conta.user_id is null or v_conta.anonimizado_em is not null
     or v_manual.id = v_conta.id then
    raise exception using errcode = 'P0001', message = 'FICHA_INVALIDA', detail = 'Escolha uma ficha manual e uma ficha com conta.';
  end if;

  update public.agendamentos set cliente_id = v_conta.id where cliente_id = v_manual.id;
  delete from public.clientes where id = v_manual.id;
end $$;

-- Envelopes públicos: invoker, uma linha.
create function public.admin_criar_agendamento(p_servico_id uuid, p_data date, p_hora time, p_cliente_id uuid default null,
                                               p_nome text default null, p_celular text default null, p_email text default null,
                                               p_preco_centavos int default null)
returns public.agendamentos
language sql security invoker set search_path = '' as $$
  select * from private.admin_criar_agendamento(p_servico_id, p_data, p_hora, p_cliente_id, p_nome, p_celular, p_email, p_preco_centavos)
$$;
create function public.admin_alterar_status(p_agendamento_id uuid, p_status public.status_agendamento, p_motivo text default null)
returns public.agendamentos
language sql security invoker set search_path = '' as $$ select * from private.admin_alterar_status(p_agendamento_id, p_status, p_motivo) $$;
create function public.admin_atualizar_cliente_manual(p_cliente_id uuid, p_nome text, p_celular text, p_email text)
returns public.clientes
language sql security invoker set search_path = '' as $$ select * from private.admin_atualizar_cliente_manual(p_cliente_id, p_nome, p_celular, p_email) $$;
create function public.admin_vincular_cliente(p_cliente_manual_id uuid, p_cliente_conta_id uuid) returns void
language sql security invoker set search_path = '' as $$ select private.admin_vincular_cliente(p_cliente_manual_id, p_cliente_conta_id) $$;

-- o validador é interno (só as funções acima, rodando como definer, o chamam); as demais, só authenticated
revoke execute on function private.validar_ficha_manual(text, text, text) from public, anon, authenticated, service_role;
revoke execute on function private.admin_criar_agendamento(uuid, date, time, uuid, text, text, text, int) from public, anon, service_role;
revoke execute on function private.admin_alterar_status(uuid, public.status_agendamento, text) from public, anon, service_role;
revoke execute on function private.admin_atualizar_cliente_manual(uuid, text, text, text) from public, anon, service_role;
revoke execute on function private.admin_vincular_cliente(uuid, uuid) from public, anon, service_role;
revoke execute on function public.admin_criar_agendamento(uuid, date, time, uuid, text, text, text, int) from public, anon, service_role;
revoke execute on function public.admin_alterar_status(uuid, public.status_agendamento, text) from public, anon, service_role;
revoke execute on function public.admin_atualizar_cliente_manual(uuid, text, text, text) from public, anon, service_role;
revoke execute on function public.admin_vincular_cliente(uuid, uuid) from public, anon, service_role;

grant execute on function private.admin_criar_agendamento(uuid, date, time, uuid, text, text, text, int) to authenticated;
grant execute on function private.admin_alterar_status(uuid, public.status_agendamento, text) to authenticated;
grant execute on function private.admin_atualizar_cliente_manual(uuid, text, text, text) to authenticated;
grant execute on function private.admin_vincular_cliente(uuid, uuid) to authenticated;
grant execute on function public.admin_criar_agendamento(uuid, date, time, uuid, text, text, text, int) to authenticated;
grant execute on function public.admin_alterar_status(uuid, public.status_agendamento, text) to authenticated;
grant execute on function public.admin_atualizar_cliente_manual(uuid, text, text, text) to authenticated;
grant execute on function public.admin_vincular_cliente(uuid, uuid) to authenticated;
