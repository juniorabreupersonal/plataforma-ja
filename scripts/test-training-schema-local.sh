#!/usr/bin/env bash
# Executa somente sobre postgres:17 recém-criado sem rede, sem portas, sem volumes.
# Nunca lê DATABASE_URL nem envia migrações para Supabase remoto.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
image="postgres:17"
if ! docker image inspect "$image" >/dev/null 2>&1; then
  echo 'Imagem postgres:17 não encontrada; obtenha-a no CI antes de iniciar.' >&2
  exit 2
fi
id="$(docker run --detach --rm --pull never --network none --env POSTGRES_HOST_AUTH_METHOD=trust "$image")"
cleanup() { docker rm --force "$id" >/dev/null 2>&1 || true; }
trap cleanup EXIT
ready=false
for attempt in {1..80}; do
  if docker exec "$id" sh -c 'test "$(cat /proc/1/comm)" = postgres && pg_isready --username postgres' >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep 0.25
done
if [[ "$ready" != true ]]; then echo 'Banco descartável indisponível.' >&2; exit 1; fi
{
  cat "$root/supabase/tests/fixtures/auth_scaffold.sql"
  cat "$root/supabase/tests/fixtures/existing_users.sql"
  cat "$root/supabase/migrations/202610250001_identity_foundation.sql"
  cat "$root/supabase/migrations/202611140001_exclusive_owner_panels.sql"
  cat "$root/supabase/proposals/202612020001_training_history_draft.sql"
  cat "$root/supabase/proposals/202612020002_training_write_rpcs_draft.sql"
  cat "$root/supabase/proposals/202612030001_training_idempotency_draft.sql"
  cat "$root/supabase/proposals/202612030002_intake_consent_draft.sql"
  cat "$root/supabase/tests/training_history_security.sql"
} | docker exec --interactive "$id" psql --username postgres --dbname postgres --no-psqlrc --set ON_ERROR_STOP=on --quiet
echo 'Proposta de histórico: sintaxe e testes SQL de PostgreSQL sintético aprovados.'
echo 'Não certifica Supabase Auth real, PostgREST, privacidade ou migração remota.'
