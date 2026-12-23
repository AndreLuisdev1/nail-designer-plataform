-- criar_agendamento recebe o preço que a cliente viu e recusa (PRECO_ALTERADO) se a Rachel o mudou com a página aberta.
-- Parâmetro novo é assinatura nova: drop e create, com o EXECUTE refeito. Opcional (nulo não confere), para o site já
-- publicado seguir agendando entre esta migração e o deploy. O resto da função é igual ao de 20261201001000.
drop function public.criar_agendamento(uuid, date, time);
drop function private.criar_agendamento(uuid, date, time);

create function private.criar_agendamento(p_servico_id uuid, p_data date, p_hora time, p_preco_centavos int default null)
returns public.agendamentos
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_cfg public.configuracoes;
  v_cliente public.clientes;
  v_servico public.servicos;
  v_confirmado boolean;
  v_novo public.agendamentos;
begin
  -- serializa a escrita na agenda: limite e disponibilidade são lidos já com o lock
  perform pg_advisory_xact_lock(private.chave_agenda());
  select * into v_cfg from public.configuracoes;

  -- 1. sessão autenticada, não anônima e de conta não banida
  if (select auth.uid()) is null or coalesce((select auth.jwt()) ->> 'is_anonymous', 'false') = 'true'
     or exists (select 1 from auth.users u where u.id = (select auth.uid()) and u.banned_until is not null and u.banned_until > now()) then
    raise exception using errcode = 'P0001', message = 'NAO_AUTENTICADA',
      detail = 'Entre com o código enviado ao seu e-mail para agendar.';
  end if;

  -- 2. ficha completa
  select * into v_cliente from public.clientes where user_id = (select auth.uid());
  if not found or v_cliente.nome is null or v_cliente.celular is null then
    raise exception using errcode = 'P0001', message = 'DADOS_INCOMPLETOS',
      detail = 'Informe nome e celular com DDD para agendar.';
  end if;

  -- 3. e-mail confirmado
  select u.email_confirmed_at is not null into v_confirmado from auth.users u where u.id = (select auth.uid());
  if not coalesce(v_confirmado, false) then
    raise exception using errcode = 'P0001', message = 'EMAIL_NAO_CONFIRMADO',
      detail = 'Confirme seu e-mail com o código que enviamos.';
  end if;

  -- 4. o último aceite de cada documento vale e é da versão vigente
  if (select count(*) from (
        select distinct on (c.tipo) c.concedido, c.versao_documento, c.tipo
        from public.consentimentos c
        where c.cliente_id = v_cliente.id and c.tipo in ('termos_uso', 'politica_privacidade')
        order by c.tipo, c.registrado_em desc, c.id desc
      ) u
      where u.concedido
        and u.versao_documento = case u.tipo when 'termos_uso' then v_cfg.versao_termos else v_cfg.versao_privacidade end
     ) <> 2 then
    raise exception using errcode = 'P0001', message = 'ACEITE_PENDENTE',
      detail = 'Aceite os termos de uso e a política de privacidade para continuar.';
  end if;

  -- 5. serviço ativo
  select * into v_servico from public.servicos where id = p_servico_id and ativo;
  if not found then
    raise exception using errcode = 'P0001', message = 'SERVICO_INDISPONIVEL',
      detail = 'Esse serviço não está disponível. Escolha outro.';
  end if;

  -- 5b. o preço que a cliente viu ainda é o do serviço
  if p_preco_centavos <> v_servico.preco_centavos then
    raise exception using errcode = 'P0001', message = 'PRECO_ALTERADO',
      detail = 'O preço deste serviço mudou. Confira o novo valor e confirme de novo.';
  end if;

  -- 6. limite de horários futuros
  if (select count(*) from public.agendamentos a
      where a.cliente_id = v_cliente.id and a.status in ('confirmado', 'reagendamento_pendente') and a.inicio > now()
     ) >= v_cfg.max_agendamentos_futuros then
    raise exception using errcode = 'P0001', message = 'LIMITE_AGENDAMENTOS',
      detail = format('Você já tem %s horários marcados. Fale com a Rachel para marcar mais.', v_cfg.max_agendamentos_futuros);
  end if;

  -- 7. o instante tem de ser um dos horários livres (recusa também segundos, fora da grade e fora do horizonte)
  if not exists (
    select 1 from private.slots_livres(p_servico_id, p_data, p_data) s
    where s.inicio = (p_data + p_hora) at time zone private.fuso()
  ) then
    raise exception using errcode = 'P0001', message = 'HORARIO_INDISPONIVEL',
      detail = 'Esse horário acabou de ser reservado. Escolha outro abaixo.';
  end if;

  -- 8. fotografia de preço, duração, intervalo e prazo (RF-20: mudanças futuras não alteram este agendamento)
  begin
    insert into public.agendamentos (cliente_id, servico_id, inicio, duracao_min, intervalo_min, status, origem,
                                     preco_centavos, prazo_cancelamento_horas, criado_por)
    values (v_cliente.id, v_servico.id, (p_data + p_hora) at time zone private.fuso(), v_servico.duracao_min,
            v_cfg.intervalo_min, 'confirmado', 'site', v_servico.preco_centavos, v_cfg.prazo_cancelamento_horas,
            (select auth.uid()))
    returning * into v_novo;
  exception when exclusion_violation or unique_violation then
    raise exception using errcode = 'P0001', message = 'HORARIO_INDISPONIVEL',
      detail = 'Esse horário acabou de ser reservado. Escolha outro abaixo.';
  end;
  return v_novo;
end $$;

create function public.criar_agendamento(p_servico_id uuid, p_data date, p_hora time, p_preco_centavos int default null)
returns public.agendamentos
language sql security invoker set search_path = '' as $$
  select * from private.criar_agendamento(p_servico_id, p_data, p_hora, p_preco_centavos)
$$;

revoke execute on function private.criar_agendamento(uuid, date, time, int) from public, anon, service_role;
revoke execute on function public.criar_agendamento(uuid, date, time, int) from public, anon, service_role;
grant execute on function private.criar_agendamento(uuid, date, time, int) to authenticated;
grant execute on function public.criar_agendamento(uuid, date, time, int) to authenticated;

-- a API (PostgREST) relê as assinaturas na hora, sem esperar o recarregamento automático
notify pgrst, 'reload schema';
