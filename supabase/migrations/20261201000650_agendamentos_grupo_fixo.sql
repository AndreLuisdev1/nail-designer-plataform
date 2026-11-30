-- grupo_id identifica o agendamento e seus reagendamentos; depois de criado, nunca muda
-- (mesmo corpo da versão de 0400, mais a trava no UPDATE)
create or replace function private.agendamentos_derivados() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.grupo_id := old.grupo_id;
  else
    new.grupo_id := coalesce(new.grupo_id, new.id);
  end if;
  new.fim := new.inicio + new.duracao_min * interval '1 minute';
  new.fim_com_intervalo := new.fim + new.intervalo_min * interval '1 minute';
  return new;
end $$;
