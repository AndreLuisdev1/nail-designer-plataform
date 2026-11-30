-- Janelas do mesmo dia não se sobrepõem (pausa de almoço = duas janelas)
alter table public.expediente add constraint expediente_sem_sobreposicao
  exclude using gist (dia_semana with =, faixa_horario(hora_inicio, hora_fim, '[)') with &&);

-- Nunca dois atendimentos ao mesmo tempo, folga incluída; o mesmo grupo (reagendamento) pode se sobrepor
alter table public.agendamentos add constraint agendamentos_sem_sobreposicao
  exclude using gist (grupo_id with <>, tstzrange(inicio, fim_com_intervalo, '[)') with &&)
  where (status in ('confirmado', 'reagendamento_pendente', 'concluido'));

-- No máximo um confirmado e um reagendamento pendente por grupo
create unique index agendamentos_um_confirmado_por_grupo on public.agendamentos (grupo_id) where status = 'confirmado';
create unique index agendamentos_um_pendente_por_grupo on public.agendamentos (grupo_id) where status = 'reagendamento_pendente';

create index agendamentos_cliente_inicio on public.agendamentos (cliente_id, inicio);
create index agendamentos_inicio on public.agendamentos (inicio);
-- FKs usadas em join e em delete restrict
create index agendamentos_servico_id on public.agendamentos (servico_id);
create index agendamentos_substitui_id on public.agendamentos (substitui_id) where substitui_id is not null;
create index servicos_categoria_id on public.servicos (categoria_id);
create index historico_status_agendamento_id on public.historico_status (agendamento_id);
create index consentimentos_cliente_tipo on public.consentimentos (cliente_id, tipo, registrado_em desc);
