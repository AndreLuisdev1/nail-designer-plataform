#!/bin/sh
# Único lugar com as opções do pg_dump: o workflow backup.yml e o teste restaurar-teste.mjs rodam este arquivo.
# Uso: dump.sh <url-de-conexão> <arquivo-de-saída>   (sem set -x: a URL não pode ir para o log)
# --no-owner/--no-privileges: os papéis do projeto novo já existem e mandam nos donos e permissões.
# --exclude-table-data: sessões e tokens vivos, IPs e e-mails do log não vão para o arquivo (depois de restaurar, entra-se de novo).
exec pg_dump --format=custom --no-owner --no-privileges \
  --schema=public --schema=private --schema=auth \
  --exclude-table-data=auth.refresh_tokens --exclude-table-data=auth.sessions \
  --exclude-table-data=auth.mfa_amr_claims --exclude-table-data=auth.mfa_challenges \
  --exclude-table-data=auth.flow_state --exclude-table-data=auth.one_time_tokens \
  --exclude-table-data=auth.audit_log_entries \
  --file "$2" "$1"
