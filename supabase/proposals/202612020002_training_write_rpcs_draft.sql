-- PROPOSTA DE OPERAÇÕES: aplicar somente após aprovação e ensaios em banco descartável.
-- DEPENDE de supabase/proposals/202612020001_training_history_draft.sql.
-- NÃO adicionar a supabase/migrations nesta fase.
begin;

-- Valida vínculo ativo, participações vigentes e organização ativa. Bloqueia encerramentos
-- concorrentes com locks de leitura; não concede permissão por papel global.
create function ja_private.training_care_write_allowed(p_care uuid, p_actor_role text)
returns boolean
language plpgsql security definer set search_path = pg_catalog as $$
declare c public.care_relationships;
begin
  if not ja_private.active_user() or p_actor_role not in ('professional','student') then return false; end if;
  select * into c from public.care_relationships where id=p_care and status='active' for share;
  if not found then return false; end if;
  if (p_actor_role='professional' and c.professional_user_id<>auth.uid())
    or (p_actor_role='student' and c.student_user_id<>auth.uid()) then return false; end if;
  perform 1 from public.organizations where id=c.organization_id and status='active' for share;
  if not found then return false; end if;
  perform 1 from public.organization_memberships where id=c.professional_membership_id
    and status='active' and role='professional' and user_id=c.professional_user_id for share;
  if not found then return false; end if;
  perform 1 from public.organization_memberships where id=c.student_membership_id
    and status='active' and role='student' and user_id=c.student_user_id for share;
  return found;
end;
$$;

-- Só profissional responsável pode criar uma prescrição em RASCUNHO.
-- Uma lista de exercícios simples é validada por tipo e limites.
create function public.ja_training_create_plan(
  p_care uuid, p_title text, p_model text, p_phase text, p_exercises jsonb
) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare v_plan uuid; v_version uuid; v_item jsonb; v_count integer; v_order integer:=0;
begin
  if not ja_private.training_care_write_allowed(p_care,'professional') then
    raise exception 'Not authorized' using errcode='42501';
  end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 160
     or p_phase is null or char_length(btrim(p_phase)) not between 1 and 120
     or p_model is null or p_model not in ('linear','undulating_weekly','undulating_daily','blocks','autoregulatory','custom')
     or p_exercises is null or jsonb_typeof(p_exercises)<>'array'
     or jsonb_array_length(p_exercises) not between 1 and 30 then
    raise exception 'Invalid training plan' using errcode='22023';
  end if;
  insert into public.ja_training_plans(care_relationship_id,created_by,title)
    values(p_care,auth.uid(),btrim(p_title)) returning id into v_plan;
  insert into public.ja_training_plan_versions(plan_id,version_number,author_user_id,periodization_model,phase_label)
    values(v_plan,1,auth.uid(),p_model,btrim(p_phase)) returning id into v_version;
  for v_item in select value from jsonb_array_elements(p_exercises) loop
    if jsonb_typeof(v_item)<>'object' or
      jsonb_typeof(v_item->'exerciseKey') is distinct from 'string' or
      jsonb_typeof(v_item->'variantKey') is distinct from 'string' or
      jsonb_typeof(v_item->'sets') is distinct from 'number' or
      jsonb_typeof(v_item->'repetitions') is distinct from 'number' then
      raise exception 'Invalid exercise data' using errcode='22023';
    end if;
    v_order:=v_order+1;
    insert into public.ja_training_plan_exercises(
      plan_version_id,exercise_key,variant_key,exercise_order,target_sets,
      target_repetitions,target_load_kg,target_rest_seconds)
    values(v_version,v_item->>'exerciseKey',v_item->>'variantKey',v_order,
      (v_item->>'sets')::integer,(v_item->>'repetitions')::integer,
      nullif(v_item->>'loadKg','')::numeric,
      nullif(v_item->>'restSeconds','')::integer);
  end loop;
  insert into public.audit_events(actor_user_id,database_actor,action,target_type,target_id,reason)
    values(auth.uid(),session_user,'create_draft','ja_training_plans',v_plan,'Training plan draft created');
  return v_plan;
end;
$$;

-- Aprovação explícita do profissional. A primeira entrega permite versão 1
-- e apenas uma publicação inicial. Edições futuras exigirão RPC de nova versão.
create function public.ja_training_approve_plan(p_plan uuid) returns void
language plpgsql security definer set search_path=pg_catalog as $$
declare v_plan public.ja_training_plans; v_version uuid;
begin
  select * into v_plan from public.ja_training_plans where id=p_plan for update;
  if not found or v_plan.status<>'draft'
      or v_plan.created_by<>auth.uid()
      or not ja_private.training_care_write_allowed(v_plan.care_relationship_id,'professional') then
    raise exception 'Not authorized' using errcode='42501';
  end if;
  select id into v_version from public.ja_training_plan_versions
    where plan_id=p_plan and version_number=1 and status='draft' for update;
  if not found then raise exception 'Invalid draft' using errcode='23514'; end if;
  update public.ja_training_plan_versions set status='approved', approved_at=now() where id=v_version;
  update public.ja_training_plans set status='active' where id=p_plan;
  insert into public.audit_events(actor_user_id,database_actor,action,target_type,target_id,reason)
    values(auth.uid(),session_user,'approve','ja_training_plan_versions',v_version,'Professional approved version 1');
end;
$$;

-- Aluno registra execução COMPLETA de exercício/série em operação atômica.
-- Não aceita datas arbitrárias, nem versão em rascunho, nem escrita por professor/admin.
create function public.ja_training_record_session(
  p_plan uuid, p_executions jsonb, p_session_pse numeric default null
) returns uuid
language plpgsql security definer set search_path=pg_catalog as $$
declare v_plan public.ja_training_plans; v_version uuid; v_session uuid;
        v_ex jsonb; v_set jsonb; v_item_id uuid; v_execution uuid;
        v_order integer:=0; v_ordinal integer;
begin
  select * into v_plan from public.ja_training_plans where id=p_plan and status='active' for share;
  if not found or not ja_private.training_care_write_allowed(v_plan.care_relationship_id,'student') then
    raise exception 'Not authorized' using errcode='42501'; end if;
  if p_executions is null or jsonb_typeof(p_executions)<>'array'
    or jsonb_array_length(p_executions) not between 1 and 30
    or (p_session_pse is not null and (p_session_pse<0 or p_session_pse>10)) then
    raise exception 'Invalid session' using errcode='22023'; end if;
  select id into v_version from public.ja_training_plan_versions
    where plan_id=p_plan and status='approved' order by version_number desc limit 1 for share;
  if not found then raise exception 'No approved prescription' using errcode='23514'; end if;
  insert into public.ja_training_sessions(plan_id,plan_version_id,performed_at,status,session_pse,session_pse_scale)
    values(p_plan,v_version,now(),'completed',p_session_pse,
      case when p_session_pse is null then null else 'CR10' end) returning id into v_session;
  for v_ex in select value from jsonb_array_elements(p_executions) loop
    if jsonb_typeof(v_ex)<>'object' or jsonb_typeof(v_ex->'exerciseId')<>'string'
      or jsonb_typeof(v_ex->'sets')<>'array'
      or jsonb_array_length(v_ex->'sets') not between 1 and 30 then
      raise exception 'Invalid execution' using errcode='22023'; end if;
    v_item_id:=(v_ex->>'exerciseId')::uuid;
    if not exists(select 1 from public.ja_training_plan_exercises
      where id=v_item_id and plan_version_id=v_version) then
      raise exception 'Exercise not in approved plan' using errcode='23514'; end if;
    v_order:=v_order+1;
    insert into public.ja_training_executions(session_id,plan_version_id,plan_exercise_id,performed_order)
      values(v_session,v_version,v_item_id,v_order) returning id into v_execution;
    v_ordinal:=0;
    for v_set in select value from jsonb_array_elements(v_ex->'sets') loop
      if jsonb_typeof(v_set)<>'object'
        or jsonb_typeof(v_set->'kind')<>'string'
        or jsonb_typeof(v_set->'repetitions')<>'number' then
        raise exception 'Invalid set' using errcode='22023'; end if;
      v_ordinal:=v_ordinal+1;
      insert into public.ja_training_sets(execution_id,ordinal,kind,repetitions,load_kg,rest_seconds,rir,rpe)
        values(v_execution,v_ordinal,v_set->>'kind',(v_set->>'repetitions')::integer,
          nullif(v_set->>'loadKg','')::numeric,nullif(v_set->>'restSeconds','')::integer,
          nullif(v_set->>'rir','')::integer,nullif(v_set->>'rpe','')::numeric);
    end loop;
  end loop;
  insert into public.audit_events(actor_user_id,database_actor,action,target_type,target_id,reason)
    values(auth.uid(),session_user,'record','ja_training_sessions',v_session,'Student recorded completed session');
  return v_session;
end;
$$;

revoke all on function ja_private.training_care_write_allowed(uuid,text),
  public.ja_training_create_plan(uuid,text,text,text,jsonb),
  public.ja_training_approve_plan(uuid),
  public.ja_training_record_session(uuid,jsonb,numeric)
  from public,anon,authenticated,service_role;
grant execute on function public.ja_training_create_plan(uuid,text,text,text,jsonb),
  public.ja_training_approve_plan(uuid),public.ja_training_record_session(uuid,jsonb,numeric)
  to authenticated;
-- Helper is callable only via privileged RPC; no direct EXECUTE permission.
commit;
