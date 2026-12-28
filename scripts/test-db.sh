#!/bin/sh
# Applies every migration to a throwaway PostgreSQL container and runs supabase/tests. Needs Docker.
set -eu
cd "$(dirname "$0")/.."
name="satu-rt-test-$$"
docker run -d --rm --name "$name" -e POSTGRES_PASSWORD=test postgres:17-alpine >/dev/null
trap 'docker stop "$name" >/dev/null' EXIT
until docker exec "$name" pg_isready -h 127.0.0.1 -q; do sleep 1; done
run() { docker exec -i "$name" psql -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
run -c 'CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;'
for file in supabase/migrations/*.sql; do run < "$file"; done
for file in supabase/tests/*.sql; do run -o /dev/null < "$file"; done
echo "Database tests passed."
