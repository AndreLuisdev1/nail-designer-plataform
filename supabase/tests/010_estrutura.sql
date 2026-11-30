begin;
select plan(9);

select has_schema('private', 'o schema private existe');
select has_extension('btree_gist', 'a extensão btree_gist está instalada');
-- USAGE foi concedido na migração de horários (o envelope público atravessa private); CREATE nunca
select is(has_schema_privilege('anon', 'private', 'CREATE'), false, 'anon não tem CREATE em private');

select has_type('status_agendamento', 'existe o tipo status_agendamento');
select has_type('origem_agendamento', 'existe o tipo origem_agendamento');
select has_type('origem_cliente', 'existe o tipo origem_cliente');
select has_type('tipo_consentimento', 'existe o tipo tipo_consentimento');

select enum_has_labels(
  'status_agendamento',
  array['confirmado', 'reagendamento_pendente', 'concluido', 'faltou', 'cancelado', 'reagendado', 'recusado'],
  'os status de agendamento seguem a ordem do ciclo'
);

select is(private.hoje(), (now() at time zone 'America/Sao_Paulo')::date, 'hoje é a data de São Paulo, qualquer que seja o fuso da sessão');

select * from finish();
rollback;
