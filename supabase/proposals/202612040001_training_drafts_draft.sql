-- PROPOSTA: banco descartável exclusivamente. NÃO aplicar em Supabase hospedado.
-- Depende de 202612020001_training_history_draft.sql e 202612020002_training_write_rpcs_draft.sql.
-- Primeira entrega: salvar e retomar rascunhos. A conclusão atômica vem em outra revisão.
begin;

create table public.ja_training_session_drafts (
  id uuid primary key,
  student_user_id uuid not null references public.profiles(user_id) on delete restrict,
  plan_id uuid not null references public.ja_training_plans(id) on delete restrict,
  plan_version_id uuid not null,
  payload jsonb not null default '[]'::jsonb,
  revision bigint not null default 1 check (revision > 0),
  status text not null default 'draft' check (status in ('draft','completed','partial','discarded')),
  finalized_session_id uuid references public.ja_training_sessions(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (jsonb_typeof(payload)='array'),
  check ((status in ('draft','discarded') and finalized_session_id is null)
      or (status in ('completed','partial') and finalized_session_id is not null)),
  foreign key (plan_version_id,plan_id)
    references public.ja_training_plan_versions(id,plan_id) on delete restrict
);
create index ja_training_draft_student_status on public.ja_training_session_drafts(student_user_id,status);
create index ja_training_draft_plan on public.ja_training_session_drafts(plan_id);

alter table public.ja_training_session_drafts enable row level security;
alter table public.ja_training_session_drafts force row level security;
revoke all on public.ja_training_session_drafts from public,anon,authenticated,service_role;
-- No direct SELECT/INSERT/UPDATE/DELETE grants or policies; authenticated access is RPC only.

-- A list may be empty. Partial sets are allowed, including NULL fields.
-- Strictly normalize and validate values before persistence; no arbitrary JSON keys.
create function ja_private.validate_training_draft_executions(p_executions jsonb,p_version uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
  v_ex jsonb; v_set jsonb; v_exid uuid; v_ids uuid[]:='{}'::uuid[];
  v_count integer:=0; v_out jsonb:='[]'::jsonb; v_sets jsonb;
  v_field text; v_val jsonb; v_num numeric;
begin
  if p_executions is null or jsonb_typeof(p_executions)<>'array'
     or jsonb_array_length(p_executions)>30 then
    raise exception 'Invalid draft executions' using errcode='22023';
  end if;
  for v_ex in select value from jsonb_array_elements(p_executions) loop
    if jsonb_typeof(v_ex)<>'object' or jsonb_typeof(v_ex->'exerciseId') is distinct from 'string'
       or (v_ex->>'exerciseId') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       or jsonb_typeof(v_ex->'sets') is distinct from 'array'
       or jsonb_array_length(v_ex->'sets')>30 then
      raise exception 'Invalid draft exercise' using errcode='22023'; end if;
    v_exid:=(v_ex->>'exerciseId')::uuid;
    if v_exid=any(v_ids) or not exists (
      select 1 from public.ja_training_plan_exercises
      where id=v_exid and plan_version_id=p_version
    ) then raise exception 'Exercise outside prescription or duplicated' using errcode='23514'; end if;
    v_ids:=array_append(v_ids,v_exid);
    v_sets:='[]'::jsonb;
    for v_set in select value from jsonb_array_elements(v_ex->'sets') loop
      v_count:=v_count+1;
      if v_count>150 or jsonb_typeof(v_set)<>'object'
         or (v_set->>'kind') not in ('working','warmup','approach')
         or (v_set->>'kind') is null then
        raise exception 'Invalid draft set' using errcode='22023'; end if;
      -- All 5 form values must be present as JSON null or numeric.
      foreach v_field in array array['repetitions','loadKg','restSeconds','rir','rpe'] loop
        if not (v_set ? v_field) then
          raise exception 'Missing set field' using errcode='22023'; end if;
        v_val:=v_set->v_field;
        if jsonb_typeof(v_val) not in ('null','number') then
          raise exception 'Invalid draft field type' using errcode='22023'; end if;
        if jsonb_typeof(v_val)='number' then
          v_num:=(v_val #>> '{}')::numeric;
          if (v_field='repetitions' and (v_num<0 or v_num>1000 or v_num<>trunc(v_num)))
             or (v_field='loadKg' and (v_num<0 or v_num>99999))
             or (v_field='restSeconds' and (v_num<0 or v_num>3600 or v_num<>trunc(v_num)))
             or (v_field='rir' and (v_num<0 or v_num>20 or v_num<>trunc(v_num)))
             or (v_field='rpe' and (v_num<0 or v_num>10)) then
             raise exception 'Out of range draft field' using errcode='22023'; end if;
        end if;
      end loop;
      v_sets:=v_sets||jsonb_build_array(jsonb_build_object(
        'kind',v_set->>'kind','repetitions',v_set->'repetitions',
        'loadKg',v_set->'loadKg','restSeconds',v_set->'restSeconds',
        'rir',v_set->'rir','rpe',v_set->'rpe'));
    end loop;
    v_out:=v_out||jsonb_build_array(jsonb_build_object('exerciseId',v_exid,'sets',v_sets));
  end loop;
  return v_out;
end;
$$;

-- First save expects revision 0; subsequent saves expect last confirmed revision.
-- Advisory lock serializes first-time insertion as well as conflicting updates.
create function public.ja_training_save_draft(
  p_draft uuid,p_plan uuid,p_plan_version uuid,p_expected_revision bigint,p_executions jsonb
) returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare
  v_actor uuid:=auth.uid(); v_care uuid; v_draft public.ja_training_session_drafts;
  v_data jsonb; v_revision bigint;
begin
  if v_actor is null or p_draft is null or p_plan is null or p_plan_version is null
     or p_expected_revision is null or p_expected_revision<0 or p_expected_revision=9223372036854775807 then
    raise exception 'Invalid draft identity' using errcode='22023'; end if;
  select care_relationship_id into v_care from public.ja_training_plans
    where id=p_plan and status='active';
  if v_care is null or not ja_private.training_care_write_allowed(v_care,'student') then
    raise exception 'Not authorized' using errcode='42501'; end if;
  -- Preserve an older authorized prescription when a plan was revised:
  -- new drafts require approved, existing drafts may retain superseded.
  -- This read is rechecked under the advisory lock below.
  -- Prevent first-write race for this draft id.
  perform pg_advisory_xact_lock(hashtextextended('JA_DRAFT:'||p_draft::text,0));
  select * into v_draft from public.ja_training_session_drafts where id=p_draft for update;
  perform 1 from public.ja_training_plan_versions
    where id=p_plan_version and plan_id=p_plan
      and (status='approved' or (v_draft.id is not null and status='superseded')) for share;
  if not found then raise exception 'Not an approved or retained prescription version' using errcode='23514'; end if;
  if v_draft.id is not null then
    if v_draft.student_user_id<>v_actor or v_draft.plan_id<>p_plan
       or v_draft.plan_version_id<>p_plan_version then
      raise exception 'Draft identity mismatch' using errcode='42501'; end if;
    if v_draft.status<>'draft' or v_draft.revision<>p_expected_revision then
      raise exception 'Draft revision conflict' using errcode='40001'; end if;
  elsif p_expected_revision<>0 then
    raise exception 'Draft revision conflict' using errcode='40001';
  end if;
  v_data:=ja_private.validate_training_draft_executions(p_executions,p_plan_version);
  v_revision:=p_expected_revision+1;
  if v_draft.id is not null then
    update public.ja_training_session_drafts
      set payload=v_data,revision=v_revision,updated_at=now()
      where id=p_draft;
  else
    insert into public.ja_training_session_drafts(
      id,student_user_id,plan_id,plan_version_id,payload,revision)
      values(p_draft,v_actor,p_plan,p_plan_version,v_data,v_revision);
  end if;
  insert into public.audit_events(actor_user_id,database_actor,action,target_type,target_id,reason)
    values(v_actor,session_user,'save_draft','ja_training_session_drafts',p_draft,'Student saved training draft');
  return jsonb_build_object('draftId',p_draft,'revision',v_revision,'status','draft','executions',v_data);
end;
$$;

create function public.ja_training_get_draft(p_draft uuid)
returns jsonb
language plpgsql security definer set search_path=pg_catalog as $$
declare v_draft public.ja_training_session_drafts; v_actor uuid:=auth.uid(); v_care uuid;
begin
  if v_actor is null or p_draft is null or not ja_private.active_user() then
    raise exception 'Not authorized' using errcode='42501'; end if;
  select * into v_draft from public.ja_training_session_drafts where id=p_draft;
  if not found or v_draft.student_user_id<>v_actor then
    raise exception 'Not authorized' using errcode='42501'; end if;
  select care_relationship_id into v_care from public.ja_training_plans where id=v_draft.plan_id;
  if v_care is null or not ja_private.training_care_write_allowed(v_care,'student') then
    raise exception 'Not authorized' using errcode='42501'; end if;
  return jsonb_build_object('draftId',v_draft.id,'planId',v_draft.plan_id,
      'planVersionId',v_draft.plan_version_id,'revision',v_draft.revision,
      'status',v_draft.status,'executions',v_draft.payload,'updatedAt',v_draft.updated_at);
end;
$$;

revoke all on function ja_private.validate_training_draft_executions(jsonb,uuid),
  public.ja_training_save_draft(uuid,uuid,uuid,bigint,jsonb),
  public.ja_training_get_draft(uuid) from public,anon,authenticated,service_role;
grant execute on function public.ja_training_save_draft(uuid,uuid,uuid,bigint,jsonb),
  public.ja_training_get_draft(uuid) to authenticated;
-- Helper remains uncallable from API roles. No direct table grants.
commit;
