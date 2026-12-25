#!/usr/bin/env bash
# Arranca el PostgreSQL local y crea el usuario y las bases de desarrollo y pruebas.
# Pensado para Debian/Ubuntu (incluidas las sesiones en la nube). Se puede repetir.
set -euo pipefail
cd "$(dirname "$0")/.."

como_postgres() {
  if [ "$(id -u)" = 0 ]; then runuser -u postgres -- "$@"; else sudo -u postgres "$@"; fi
}

if ! pg_isready -q -h localhost; then
  if [ "$(id -u)" = 0 ]; then service postgresql start; else sudo service postgresql start; fi
fi
for _ in $(seq 30); do pg_isready -q -h localhost && break; sleep 1; done
pg_isready -h localhost

cd /
if [ "$(como_postgres psql -tAc "select 1 from pg_roles where rolname='inventario'")" != 1 ]; then
  como_postgres psql -qc "create role inventario login password 'inventario'"
fi
for db in inventario inventario_test; do
  if [ "$(como_postgres psql -tAc "select 1 from pg_database where datname='$db'")" != 1 ]; then
    como_postgres createdb -O inventario "$db"
  fi
done
cd - >/dev/null

[ -f .env ] || cp .env.example .env
npm run --silent db:migrate
