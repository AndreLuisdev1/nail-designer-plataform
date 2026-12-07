#!/bin/sh
# Único lugar com a receita de restauração: o teste restaurar-teste.mjs e o dono rodam este arquivo.
# Uso: restaurar.sh <url-de-superusuário> <arquivo.dump>   (banco com as migrações aplicadas e sem dados: db reset --no-seed)
# --data-only: o schema vem das migrações. --disable-triggers (exige superusuário, o supabase_admin do stack local): sem ele
# o ao_criar_usuario duplicaria a ficha e as FKs falhariam pela ordem. O postgres hospedado não é superusuário: não serve.
# -L e truncate: auth.schema_migrations, configuracoes e contato já vêm povoadas pelas migrações e o COPY colidiria.
# Primeiro de tudo, só banco local: o truncate abaixo é destrutivo.
case "$1" in *@127.0.0.1:*|*@localhost:*) ;; *) echo "só banco local" >&2; exit 1;; esac
set -e
lista=$(mktemp)
trap 'rm -f "$lista"' EXIT
psql "$1" -q -c 'truncate public.configuracoes, public.contato'
pg_restore -l "$2" | grep -v 'TABLE DATA auth schema_migrations' > "$lista"
pg_restore --data-only --disable-triggers --exit-on-error --no-owner --no-privileges -L "$lista" -d "$1" "$2"
