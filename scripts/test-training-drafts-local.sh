#!/usr/bin/env bash
# Teste somente em postgres:17 descartável, sem rede, portas, volume ou destino remoto.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
image=postgres:17
docker image inspect "$image" >/dev/null 2>&1 || { echo "Imagem postgres:17 não disponível" >&2; exit 2; }
id="$(docker run --detach --rm --pull never --network none --env POSTGRES_HOST_AUTH_METHOD=trust "$image")"
cleanup() { docker rm --force "$id" >/dev/null 2>&1 || true; }
trap cleanup EXIT
for attempt in {1..80}; do
  if docker exec "$id" pg_isready --username postgres >/dev/null 2>&1; then break; fi
  sleep .25
done
docker exec "$id" pg_isready --username postgres >/dev/null
{
  cat "$root/supabase/tests/fixtures/auth_scaffold.sql"
  cat "$root/supabase/tests/fixtures/existing_users.sql"
  cat "$root/supabase/migrations/202610250001_identity_foundation.sql"
  cat "$root/supabase/migrations/202611140001_exclusive_owner_panels.sql"
  cat "$root/supabase/proposals/202612020001_training_history_draft.sql"
  cat "$root/supabase/proposals/202612020002_training_write_rpcs_draft.sql"
  cat "$root/supabase/proposals/202612030001_training_idempotency_draft.sql"
  cat "$root/supabase/proposals/202612040001_training_drafts_draft.sql"
  cat "$root/supabase/tests/training_drafts_security.sql"
} | docker exec --interactive "$id" psql -X -U postgres -d postgres -v ON_ERROR_STOP=on --quiet
echo "PostgreSQL descartável: testes de rascunhos passaram."
echo "Este ensaio não valida Auth/JWT real, PostgREST nem publicação."
