#!/usr/bin/env bash
# Teste somente em postgres:17 descartável, sem rede, portas, volume ou destino remoto.
set -euo pipefail
root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
image=postgres:17
docker image inspect "$image" >/dev/null 2>&1 || { echo "Imagem postgres:17 não disponível" >&2; exit 2; }
id="$(docker run --detach --rm --pull never --network none --env POSTGRES_HOST_AUTH_METHOD=trust "$image")" || { echo "Falha ao criar PostgreSQL descartável" >&2; exit 2; }
cleanup() { docker rm --force "$id" >/dev/null 2>&1 || true; }
trap cleanup EXIT
ready=false
for attempt in {1..120}; do
  # Startup de postgres:17 pode reiniciar o servidor após initdb.
  # Verificar uma consulta real, não apenas pg_isready durante a inicialização.
  if docker exec "$id" psql -X -U postgres -d postgres -Atqc 'select 1' >/dev/null 2>&1; then
    ready=true
    break
  fi
  sleep .5
done
if [[ "$ready" != true ]]; then
  echo "PostgreSQL descartável não aceitou consultas de verificação." >&2
  docker ps --all --filter "id=$id" --format 'container={{.ID}} status={{.Status}}' >&2 || true
  docker logs --tail 35 "$id" >&2 || true
  exit 2
fi
echo "PostgreSQL descartável disponível; iniciando validação SQL."
{
  cat "$root/supabase/tests/fixtures/auth_scaffold.sql"
  cat "$root/supabase/tests/fixtures/existing_users.sql"
  cat "$root/supabase/migrations/202610250001_identity_foundation.sql"
  cat "$root/supabase/migrations/202611140001_exclusive_owner_panels.sql"
  cat "$root/supabase/proposals/202612020001_training_history_draft.sql"
  cat "$root/supabase/proposals/202612020002_training_write_rpcs_draft.sql"
  cat "$root/supabase/proposals/202612030001_training_idempotency_draft.sql"
  cat "$root/supabase/proposals/202612040001_training_drafts_draft.sql"
  cat "$root/supabase/proposals/202612090001_training_draft_finalization_draft.sql"
  cat "$root/supabase/tests/training_drafts_security.sql"
} | docker exec --interactive "$id" psql -X -U postgres -d postgres -v ON_ERROR_STOP=on --quiet
echo "PostgreSQL descartável: testes de rascunhos passaram."
echo "Este ensaio não valida Auth/JWT real, PostgREST nem publicação."
