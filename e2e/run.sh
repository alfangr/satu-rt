#!/bin/sh
# Runs the end to end tests against a throwaway stack: PostgreSQL, PostgREST, a fake Storage,
# the app. Needs Docker and `npx playwright install chromium`.
# It runs the production build.
set -eu
cd "$(dirname "$0")/.."

export SUPABASE_URL=http://127.0.0.1:54331
export SESSION_SECRET=e2e-only-session-secret-0123456789abcdef
export CRON_SECRET=e2e-only-cron-secret-0123456789
# Empty on purpose: the tests must never reach EZVIZ with keys from a local .env file.
export EZVIZ_APP_KEY= EZVIZ_APP_SECRET=
export NEXT_TELEMETRY_DISABLED=1 TURBO_TELEMETRY_DISABLED=1
JWT_SECRET=e2e-only-jwt-secret-0123456789abcdefgh
export SUPABASE_SECRET_KEY="$(node -e 'const c=require("node:crypto"),b=(o)=>Buffer.from(JSON.stringify(o)).toString("base64url");const d=b({alg:"HS256",typ:"JWT"})+"."+b({role:"service_role"});process.stdout.write(d+"."+c.createHmac("sha256",process.argv[1]).update(d).digest("base64url"))' "$JWT_SECRET")"

name="satu-rt-e2e-$$"
pids=""
cleanup() {
  for pid in $pids; do kill "$pid" 2>/dev/null || true; done
  docker stop "$name-rest" "$name-db" >/dev/null 2>&1 || true
  docker network rm "$name" >/dev/null 2>&1 || true
}
trap cleanup EXIT INT TERM

for port in 3100 54330 54331; do
  if lsof -nP -iTCP:$port -sTCP:LISTEN >/dev/null 2>&1; then echo "Port $port is in use." >&2; exit 1; fi
done

npm run build

docker network create "$name" >/dev/null
docker run -d --rm --name "$name-db" --network "$name" -e POSTGRES_PASSWORD=e2e postgres:17-alpine >/dev/null
until docker exec "$name-db" pg_isready -h 127.0.0.1 -q; do sleep 1; done
sql() { docker exec -i "$name-db" psql -U postgres -v ON_ERROR_STOP=1 -q "$@"; }
sql -c "CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE ROLE authenticator LOGIN PASSWORD 'e2e' NOINHERIT; GRANT service_role TO authenticator;"
for file in supabase/migrations/*.sql; do sql < "$file"; done

docker run -d --rm --name "$name-rest" --network "$name" -p 127.0.0.1:54330:3000 \
  -e PGRST_DB_URI="postgres://authenticator:e2e@$name-db:5432/postgres" -e PGRST_DB_SCHEMAS=public \
  -e PGRST_JWT_SECRET="$JWT_SECRET" postgrest/postgrest >/dev/null
node e2e/fake-supabase.mjs & pids="$pids $!"
until curl -sf -o /dev/null -H "Authorization: Bearer $SUPABASE_SECRET_KEY" http://127.0.0.1:54331/rest/v1/; do sleep 1; done

(cd apps/web && ../../node_modules/.bin/tsx scripts/seed.ts)
sql -c "UPDATE settings SET bank_name = 'Bank Contoh', bank_account = '000111222'"
sql < e2e/isolation.sql
export E2E_SUPERADMIN_PIN="$(cd apps/web && NAME=Owner PHONE=081900000001 ../../node_modules/.bin/tsx scripts/create-superadmin.ts | sed -E 's/.*initial PIN ([0-9]{6}).*/\1/')"

(cd apps/web && exec ../../node_modules/.bin/next start -p 3100) & pids="$pids $!"
until curl -sf -o /dev/null http://localhost:3100/login; do sleep 1; done

npx playwright test -c e2e "$@"
