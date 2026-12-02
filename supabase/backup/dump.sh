#!/bin/sh
# Único lugar com as opções do pg_dump: o workflow backup.yml e o teste restaurar-teste.mjs rodam este arquivo.
# Uso: dump.sh <url-de-conexão> <arquivo-de-saída>   (sem set -x: a URL não pode ir para o log)
# --no-owner/--no-privileges: os papéis do projeto novo já existem e mandam nos donos e permissões.
exec pg_dump --format=custom --no-owner --no-privileges \
  --schema=public --schema=private --schema=auth --file "$2" "$1"
