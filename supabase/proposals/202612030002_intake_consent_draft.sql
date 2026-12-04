-- RASCUNHO — NUNCA APLICAR REMOTAMENTE SEM REVISÃO/CONSENTIMENTO.
-- Depende das migrações de identidade e da tabela public.care_relationships.
-- Guardar dados sensíveis no Supabase protegido, não no WhatsApp nem em logs.
begin;
create table public.ja_intake_submissions(
 id uuid primary key default gen_random_uuid(),
 care_relationship_id uuid not null references public.care_relationships(id) on delete restrict,
 student_user_id uuid not null references public.profiles(user_id) on delete restrict,
 questionnaire_version text not null check(questionnaire_version='JA-INTAKE-001'),
 answers jsonb not null,
 status text not null default 'awaiting_professional_review'
    check(status in ('awaiting_professional_review','additional_information_needed','reviewed')),
 consent_at timestamptz not null,
 consent_statement_version text not null check(consent_statement_version='JA-INTAKE-CONSENT-001'),
 submitted_at timestamptz not null default now(),
 reviewed_at timestamptz,
 reviewed_by uuid references public.profiles(user_id) on delete restrict,
 review_note text,
 unique(care_relationship_id,student_user_id,questionnaire_version),
 check ((reviewed_at is null and reviewed_by is null) or (reviewed_at is not null and reviewed_by is not null))
);
create index ja_intake_care_idx on public.ja_intake_submissions(care_relationship_id);
alter table public.ja_intake_submissions enable row level security;
alter table public.ja_intake_submissions force row level security;
revoke all on public.ja_intake_submissions from public,anon,authenticated,service_role;
grant select on public.ja_intake_submissions to authenticated;
-- Student sees own submission; professional only during active approved care relation.
create policy ja_intake_read on public.ja_intake_submissions for select to authenticated
 using (ja_private.active_user() and
 (student_user_id=auth.uid() or
  exists(select 1 from public.care_relationships c
    join public.organizations o on o.id=c.organization_id and o.status='active'
    join public.organization_memberships m on m.id=c.professional_membership_id
      and m.role='professional' and m.status='active'
    where c.id=care_relationship_id and c.status='active'
      and c.professional_user_id=auth.uid() and m.user_id=auth.uid())));

create function public.ja_intake_submit(p_care uuid,p_answers jsonb,p_consent boolean)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare v_student uuid:=auth.uid(); v_care public.care_relationships; v_id uuid;
begin
 if v_student is null or p_consent is distinct from true or not ja_private.active_user() then
   raise exception 'Consent and authentication required' using errcode='42501'; end if;
 select * into v_care from public.care_relationships where id=p_care and status='active' for share;
 if not found or v_care.student_user_id<>v_student then
   raise exception 'Not authorized' using errcode='42501'; end if;
 if not exists(select 1 from public.organizations where id=v_care.organization_id and status='active')
    or not exists(select 1 from public.organization_memberships
      where id=v_care.student_membership_id and user_id=v_student and role='student' and status='active')
    or not exists(select 1 from public.organization_memberships
      where id=v_care.professional_membership_id and user_id=v_care.professional_user_id and role='professional' and status='active') then
   raise exception 'Not authorized' using errcode='42501'; end if;
 if p_answers is null or jsonb_typeof(p_answers)<>'object'
   or pg_catalog.length(p_answers::text)>6000
   or jsonb_typeof(p_answers->'goal') is distinct from 'string'
   or p_answers->>'goal' not in ('hipertrofia','estetica','condicionamento','saude_bem_estar','retorno_atividade','outro')
   or jsonb_typeof(p_answers->'experience') is distinct from 'string'
   or p_answers->>'experience' not in ('iniciante','retornando','regular')
   or jsonb_typeof(p_answers->'equipment') is distinct from 'string'
   or p_answers->>'equipment' not in ('academia','casa_com_equipamentos','casa_sem_equipamentos','outro')
   or jsonb_typeof(p_answers->'painOrLimitation') is distinct from 'string'
   or p_answers->>'painOrLimitation' not in ('sim','nao','prefiro_discutir_com_profissional')
   or jsonb_typeof(p_answers->'medicalFollowup') is distinct from 'string'
   or p_answers->>'medicalFollowup' not in ('sim','nao','nao_sei','prefiro_discutir_com_profissional')
   or jsonb_typeof(p_answers->'recentSymptoms') is distinct from 'string'
   or p_answers->>'recentSymptoms' not in ('sim','nao','prefiro_discutir_com_profissional')
   or jsonb_typeof(p_answers->'availableDays') is distinct from 'number'
   or jsonb_typeof(p_answers->'sessionMinutes') is distinct from 'number'
   or (p_answers->>'availableDays')::numeric <> trunc((p_answers->>'availableDays')::numeric)
   or (p_answers->>'availableDays')::numeric not between 1 and 7
   or (p_answers->>'sessionMinutes')::numeric <> trunc((p_answers->>'sessionMinutes')::numeric)
   or (p_answers->>'sessionMinutes')::numeric not between 15 and 180
   or (p_answers ? 'additionalContext' and (
      jsonb_typeof(p_answers->'additionalContext')<>'string'
      or char_length(p_answers->>'additionalContext')>500))
 then raise exception 'Invalid intake form' using errcode='22023'; end if;
 insert into public.ja_intake_submissions(care_relationship_id,student_user_id,questionnaire_version,answers,
   consent_statement_version,consent_at)
 values(p_care,v_student,'JA-INTAKE-001',p_answers,'JA-INTAKE-CONSENT-001',now())
 returning id into v_id;
 insert into public.audit_events(actor_user_id,database_actor,action,target_type,target_id,reason)
 values(v_student,session_user,'submit','ja_intake_submissions',v_id,'Student submitted consented triage');
 return v_id;
end;
$$;

create function public.ja_intake_review(p_intake uuid,p_status text,p_review_note text)
returns void language plpgsql security definer set search_path=pg_catalog as $$
declare v_record public.ja_intake_submissions; v_care public.care_relationships;
begin
 select * into v_record from public.ja_intake_submissions where id=p_intake for update;
 if not found or p_status not in ('additional_information_needed','reviewed')
   or p_review_note is null or char_length(btrim(p_review_note)) not between 1 and 1500 then
   raise exception 'Invalid professional review' using errcode='22023'; end if;
 select * into v_care from public.care_relationships where id=v_record.care_relationship_id and status='active' for share;
 if not found or v_care.professional_user_id<>auth.uid()
   or not ja_private.active_user()
   or not exists(select 1 from public.organizations where id=v_care.organization_id and status='active')
   or not exists(select 1 from public.organization_memberships where id=v_care.professional_membership_id
     and user_id=auth.uid() and role='professional' and status='active') then
   raise exception 'Not authorized' using errcode='42501'; end if;
 update public.ja_intake_submissions set status=p_status,review_note=btrim(p_review_note),
  reviewed_by=auth.uid(),reviewed_at=now() where id=p_intake;
 insert into public.audit_events(actor_user_id,database_actor,action,target_type,target_id,reason)
 values(auth.uid(),session_user,'review','ja_intake_submissions',p_intake,'Professional reviewed triage');
end;
$$;
revoke all on function public.ja_intake_submit(uuid,jsonb,boolean),
 public.ja_intake_review(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.ja_intake_submit(uuid,jsonb,boolean),
 public.ja_intake_review(uuid,text,text) to authenticated;
commit;
