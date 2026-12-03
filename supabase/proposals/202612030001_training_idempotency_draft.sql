-- PROPOSTA SOMENTE EM AMBIENTE DESCARTÁVEL. Não migrar remotamente.
-- Depende da proposta 202612020002_training_write_rpcs_draft.sql.
-- Uma chave por envio é estável entre retentativas. O identificador e o conteúdo
-- não podem ser reutilizados para outro plano/conteúdo.
begin;

create table public.ja_training_submission_keys (
  actor_user_id uuid not null references public.profiles(user_id) on delete restrict,
  request_id uuid not null,
  plan_id uuid not null references public.ja_training_plans(id) on delete restrict,
  request_hash text not null check (char_length(request_hash) = 32),
  session_id uuid not null unique references public.ja_training_sessions(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (actor_user_id, request_id)
);
alter table public.ja_training_submission_keys enable row level security;
alter table public.ja_training_submission_keys force row level security;
revoke all on public.ja_training_submission_keys from public,anon,authenticated,service_role;
-- Sem políticas e sem grants: acesso apenas por RPC SECURITY DEFINER auditada.

create function public.ja_training_record_session_once(
  p_plan uuid, p_executions jsonb, p_session_pse numeric, p_request_id uuid
) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare
  v_actor uuid := auth.uid();
  v_care uuid;
  v_existing public.ja_training_submission_keys;
  v_hash text;
  v_session uuid;
begin
  if v_actor is null or p_request_id is null or p_plan is null
    or p_executions is null or jsonb_typeof(p_executions) <> 'array' then
    raise exception 'Invalid training submission' using errcode='22023';
  end if;

  -- O identificador de envio não é uma credencial. O usuário precisa
  -- continuar autorizado mesmo ao consultar a confirmação de um envio anterior.
  select care_relationship_id into v_care
    from public.ja_training_plans where id=p_plan;
  if v_care is null or not ja_private.training_care_write_allowed(v_care,'student') then
    raise exception 'Not authorized' using errcode='42501';
  end if;

  -- Concorrência: retentativas do mesmo usuário/chave aguardam o primeiro
  -- commit, depois obtêm a mesma sessão, sem gravar séries duas vezes.
  perform pg_advisory_xact_lock(hashtextextended(v_actor::text || ':' || p_request_id::text, 0));
  v_hash := md5(p_plan::text || '|' || p_executions::text || '|' || coalesce(p_session_pse::text,'null'));
  select * into v_existing from public.ja_training_submission_keys
    where actor_user_id=v_actor and request_id=p_request_id;
  if found then
    if v_existing.plan_id <> p_plan or v_existing.request_hash <> v_hash then
      raise exception 'Submission key reused with different data' using errcode='23505';
    end if;
    return v_existing.session_id;
  end if;

  -- A RPC original mantém as verificações de prescrição e grava tudo
  -- transacionalmente. Ela não é executável diretamente por authenticated.
  v_session := public.ja_training_record_session(p_plan,p_executions,p_session_pse);
  insert into public.ja_training_submission_keys(actor_user_id,request_id,plan_id,request_hash,session_id)
    values(v_actor,p_request_id,p_plan,v_hash,v_session);
  return v_session;
end;
$$;

revoke all on function public.ja_training_record_session_once(uuid,jsonb,numeric,uuid)
  from public,anon,authenticated,service_role;
grant execute on function public.ja_training_record_session_once(uuid,jsonb,numeric,uuid)
  to authenticated;
-- Remover bypass de API: a função interna continua acessível pelo proprietário
-- da wrapper SECURITY DEFINER, mas não diretamente pelo JWT do aluno.
revoke execute on function public.ja_training_record_session(uuid,jsonb,numeric)
  from public,anon,authenticated,service_role;
commit;
