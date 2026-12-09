-- SOMENTE PROPOSTA. Não aplicar ao Supabase remoto. Depende de 202612040001_training_drafts_draft.sql
-- Uma sessão parcial ENCERRADA não é um rascunho retomável.
begin;

alter table public.ja_training_session_drafts
  add column finalization_request_id uuid,
  add column finalization_fingerprint text,
  add column finalized_from_revision bigint,
  add column ending_note text,
  add constraint ja_draft_finalization_fields_check check (
    (
      status in ('draft','discarded') and finalization_request_id is null
      and finalization_fingerprint is null and finalized_from_revision is null
      and ending_note is null
    )
    or
    (
      status in ('completed','partial') and finalization_request_id is not null
      and finalization_fingerprint is not null
      and char_length(finalization_fingerprint)=32
      and finalized_from_revision > 0
      and (ending_note is null or char_length(ending_note) <= 500)
    )
  );
-- The same request ID must not conclude two different drafts of the same student.
create unique index ja_training_draft_finalization_once
  on public.ja_training_session_drafts(student_user_id,finalization_request_id)
  where finalization_request_id is not null;

create function public.ja_training_finish_draft_once(
  p_draft uuid,
  p_expected_revision bigint,
  p_request_id uuid,
  p_end_status text,
  p_session_pse numeric,
  p_ending_note text default null
) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare
  v_actor uuid:=auth.uid();
  v_draft public.ja_training_session_drafts;
  v_care uuid; v_plan_status text; v_version_status text;
  v_fingerprint text; v_ex jsonb; v_set jsonb;
  v_ex_id uuid; v_execution uuid; v_session uuid;
  v_order integer:=0; v_ordinal integer; v_working integer:=0;
  v_count integer:=0; v_exercise_count integer:=0;
begin
  if v_actor is null or p_draft is null or p_request_id is null
     or p_expected_revision is null or p_expected_revision<1
     or p_end_status is null or p_end_status not in ('completed','partial')
     or (p_session_pse is not null and (p_session_pse<0 or p_session_pse>10))
     or (p_ending_note is not null and (char_length(p_ending_note)>500 or p_end_status<>'partial'))
  then raise exception 'Invalid completion request' using errcode='22023'; end if;

  -- Same lock discipline as the saving RPC. Row locks serialize competing finalizations.
  perform pg_advisory_xact_lock(hashtextextended('JA_DRAFT:'||p_draft::text,0));
  select * into v_draft from public.ja_training_session_drafts where id=p_draft for update;
  if not found or v_draft.student_user_id<>v_actor then
    raise exception 'Not authorized' using errcode='42501'; end if;
  select p.care_relationship_id,p.status into v_care,v_plan_status
    from public.ja_training_plans p where p.id=v_draft.plan_id for share;
  if v_care is null or v_plan_status<>'active'
     or not ja_private.training_care_write_allowed(v_care,'student') then
    raise exception 'Not authorized' using errcode='42501'; end if;

  -- Verify same original request on replay. No new row or audit entry.
  v_fingerprint:=md5(
    p_draft::text||'|'||p_expected_revision::text||'|'||
    p_request_id::text||'|'||p_end_status||'|'||
    coalesce(p_session_pse::text,'NULL')||'|'||
    coalesce(p_ending_note,'NULL')
  );
  if v_draft.status in ('completed','partial') then
    if v_draft.finalization_request_id=p_request_id
       and v_draft.finalization_fingerprint=v_fingerprint
       and v_draft.finalized_from_revision=p_expected_revision then
      return jsonb_build_object('sessionId',v_draft.finalized_session_id,
        'status',v_draft.status,'replayed',true);
    end if;
    raise exception 'Already finalized with different request' using errcode='23505';
  end if;
  if v_draft.status<>'draft' or v_draft.revision<>p_expected_revision then
    raise exception 'Draft revision conflict' using errcode='40001'; end if;
  select status into v_version_status from public.ja_training_plan_versions
    where id=v_draft.plan_version_id and plan_id=v_draft.plan_id for share;
  if v_version_status is null or v_version_status not in ('approved','superseded') then
    raise exception 'Prescription version unavailable' using errcode='23514'; end if;

  -- Validate persisted payload again: never trust the earlier save alone.
  perform ja_private.validate_training_draft_executions(v_draft.payload,v_draft.plan_version_id);
  v_exercise_count:=jsonb_array_length(v_draft.payload);
  if v_exercise_count<1 or v_exercise_count>30 then
    raise exception 'No completed exercise to record' using errcode='22023'; end if;
  for v_ex in select value from jsonb_array_elements(v_draft.payload) loop
    if jsonb_array_length(v_ex->'sets')<1 then
      raise exception 'Incomplete exercise in final record' using errcode='22023'; end if;
    for v_set in select value from jsonb_array_elements(v_ex->'sets') loop
      if jsonb_typeof(v_set->'repetitions')<>'number' then
        raise exception 'Unfinished set cannot be finalized' using errcode='22023'; end if;
      v_count:=v_count+1;
      if v_set->>'kind'='working' then v_working:=v_working+1; end if;
    end loop;
  end loop;
  if v_working<1 or v_count>150 then
    raise exception 'At least one working set required' using errcode='22023'; end if;

  -- Everything below is one PostgreSQL transaction with the draft status update.
  insert into public.ja_training_sessions(
    plan_id,plan_version_id,performed_at,status,session_pse,session_pse_scale)
    values(v_draft.plan_id,v_draft.plan_version_id,now(),p_end_status,p_session_pse,
      case when p_session_pse is null then null else 'CR10' end)
    returning id into v_session;
  for v_ex in select value from jsonb_array_elements(v_draft.payload) loop
    v_ex_id:=(v_ex->>'exerciseId')::uuid;
    v_order:=v_order+1;
    insert into public.ja_training_executions(
      session_id,plan_version_id,plan_exercise_id,performed_order)
      values(v_session,v_draft.plan_version_id,v_ex_id,v_order)
      returning id into v_execution;
    v_ordinal:=0;
    for v_set in select value from jsonb_array_elements(v_ex->'sets') loop
      v_ordinal:=v_ordinal+1;
      insert into public.ja_training_sets(
        execution_id,ordinal,kind,repetitions,load_kg,rest_seconds,rir,rpe)
      values(v_execution,v_ordinal,v_set->>'kind',(v_set->>'repetitions')::integer,
        (v_set->>'loadKg')::numeric,(v_set->>'restSeconds')::integer,
        (v_set->>'rir')::integer,(v_set->>'rpe')::numeric);
    end loop;
  end loop;

  update public.ja_training_session_drafts set status=p_end_status,
    finalized_session_id=v_session, finalization_request_id=p_request_id,
    finalization_fingerprint=v_fingerprint,finalized_from_revision=p_expected_revision,
    ending_note=p_ending_note,updated_at=now()
    where id=p_draft;
  insert into public.audit_events(actor_user_id,database_actor,action,target_type,target_id,reason)
    values(v_actor,session_user,'record','ja_training_sessions',v_session,
      'Student finalized training draft with explicit final status');
  return jsonb_build_object('sessionId',v_session,'status',p_end_status,'replayed',false);
end;
$$;

revoke all on function public.ja_training_finish_draft_once(uuid,bigint,uuid,text,numeric,text)
 from public,anon,authenticated,service_role;
grant execute on function public.ja_training_finish_draft_once(uuid,bigint,uuid,text,numeric,text)
 to authenticated;
commit;
