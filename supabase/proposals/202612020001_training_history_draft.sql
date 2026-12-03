-- PROPOSTA NÃO EXECUTÁVEL AUTOMATICAMENTE: revisão necessária antes de promover a supabase/migrations/.
-- Somente no projeto DESCARTÁVEL ou exclusivo de homologação após aprovação específica.
-- Depende de 202610250001_identity_foundation.sql + 202611140001_exclusive_owner_panels.sql.
-- Modelo de dados de treino: nenhuma migração remota executada por este PR.
begin;

-- Identidade e vínculo já existem. Guardar dados de treino em domínio separado.
create table public.ja_training_plans (
  id uuid primary key default gen_random_uuid(),
  care_relationship_id uuid not null references public.care_relationships(id) on delete restrict,
  created_by uuid not null references public.profiles(user_id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  status text not null default 'draft' check (status in ('draft','active','finished','archived')),
  created_at timestamptz not null default now(),
  unique (id, care_relationship_id)
);
create index ja_training_plans_care on public.ja_training_plans(care_relationship_id);

create table public.ja_training_plan_versions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.ja_training_plans(id) on delete restrict,
  version_number integer not null check (version_number > 0),
  author_user_id uuid not null references public.profiles(user_id) on delete restrict,
  periodization_model text not null check (periodization_model in ('linear','undulating_weekly','undulating_daily','blocks','autoregulatory','custom')),
  phase_label text not null check (char_length(btrim(phase_label)) between 1 and 120),
  status text not null default 'draft' check (status in ('draft','approved','superseded')),
  effective_from date,
  effective_until date,
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  check (effective_until is null or (effective_from is not null and effective_until >= effective_from)),
  check ((status='draft' and approved_at is null) or (status in ('approved','superseded') and approved_at is not null)),
  unique (plan_id, version_number),
  unique (id, plan_id)
);

create table public.ja_training_plan_exercises (
  id uuid primary key default gen_random_uuid(),
  plan_version_id uuid not null references public.ja_training_plan_versions(id) on delete restrict,
  exercise_key text not null check (char_length(btrim(exercise_key)) between 1 and 120),
  variant_key text not null check (char_length(btrim(variant_key)) between 1 and 120),
  exercise_order integer not null check (exercise_order > 0),
  target_sets integer not null check (target_sets > 0),
  target_repetitions integer not null check (target_repetitions > 0),
  target_load_kg numeric(10,3) check (target_load_kg >= 0),
  target_rest_seconds integer check (target_rest_seconds >= 0),
  unique (plan_version_id, exercise_order),
  unique (id, plan_version_id)
);

create table public.ja_training_sessions (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null,
  plan_version_id uuid not null,
  planned_for date,
  performed_at timestamptz,
  status text not null default 'planned' check (status in ('planned','completed','partial','skipped')),
  session_pse numeric(4,2) check (session_pse between 0 and 10),
  session_pse_scale text check (session_pse_scale in ('CR10')),
  created_at timestamptz not null default now(),
  check ((session_pse is null) = (session_pse_scale is null)),
  foreign key (plan_version_id,plan_id) references public.ja_training_plan_versions(id,plan_id) on delete restrict,
  unique (id,plan_version_id)
);
create index ja_training_sessions_plan on public.ja_training_sessions(plan_id,planned_for);

create table public.ja_training_executions (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null,
  plan_version_id uuid not null,
  plan_exercise_id uuid not null,
  performed_order integer not null check (performed_order > 0),
  unique (session_id,performed_order),
  foreign key (session_id,plan_version_id) references public.ja_training_sessions(id,plan_version_id) on delete restrict,
  foreign key (plan_exercise_id,plan_version_id) references public.ja_training_plan_exercises(id,plan_version_id) on delete restrict
);

create table public.ja_training_sets (
  id uuid primary key default gen_random_uuid(),
  execution_id uuid not null references public.ja_training_executions(id) on delete restrict,
  ordinal integer not null check (ordinal > 0),
  kind text not null check (kind in ('warmup','approach','working')),
  repetitions integer not null check (repetitions >= 0),
  load_kg numeric(10,3) check (load_kg >= 0),
  rest_seconds integer check (rest_seconds >= 0),
  rir integer check (rir between 0 and 20),
  rpe numeric(4,2) check (rpe between 0 and 10),
  recorded_at timestamptz not null default now(),
  unique (execution_id,ordinal)
);

-- Preferências de apresentação são pessoais e não determinam acesso a resultados.
create table public.ja_training_view_preferences (
  user_id uuid not null references public.profiles(user_id) on delete restrict,
  panel_role text not null check (panel_role in ('student','professional')),
  show_chart boolean not null default false,
  show_table boolean not null default false,
  show_absolute boolean not null default true,
  show_percentage boolean not null default false,
  chart_type text not null default 'bars' check (chart_type in ('bars','line')),
  updated_at timestamptz not null default now(),
  primary key (user_id,panel_role)
);

-- A função é somente autorização de LEITURA: não concede direitos de escrita.
-- Profissional: vínculo e membros vigentes, organização ativa.
-- Aluno: próprio histórico, inclusive depois do encerramento do vínculo.
-- Nem o proprietário global obtém acesso assistencial por seu papel global.
create function ja_private.can_read_training_care(p_care uuid) returns boolean
language sql stable security definer set search_path = pg_catalog as $$
  select ja_private.active_user() and exists (
    select 1
    from public.care_relationships c
    where c.id = p_care
      and (
        c.student_user_id = auth.uid()
        or (
          c.professional_user_id = auth.uid()
          and c.status = 'active'
          and exists (
            select 1 from public.organizations o
            where o.id = c.organization_id and o.status = 'active'
          )
          and exists (
            select 1 from public.organization_memberships m
            where m.id = c.professional_membership_id and m.user_id = auth.uid()
              and m.organization_id = c.organization_id and m.role = 'professional' and m.status = 'active'
          )
        )
      )
  );
$$;

create function ja_private.can_read_training_plan(p_plan uuid) returns boolean
language sql stable security definer set search_path = pg_catalog as $$
  select exists (
    select 1 from public.ja_training_plans p
    where p.id = p_plan and ja_private.can_read_training_care(p.care_relationship_id)
  );
$$;

create function ja_private.can_read_training_version(p_version uuid) returns boolean
language sql stable security definer set search_path = pg_catalog as $$
  select exists (
    select 1 from public.ja_training_plan_versions v
    where v.id = p_version and ja_private.can_read_training_plan(v.plan_id)
  );
$$;

create function ja_private.can_read_training_session(p_session uuid) returns boolean
language sql stable security definer set search_path = pg_catalog as $$
  select exists (
    select 1 from public.ja_training_sessions s
    where s.id = p_session and ja_private.can_read_training_plan(s.plan_id)
  );
$$;

create function ja_private.can_read_training_execution(p_execution uuid) returns boolean
language sql stable security definer set search_path = pg_catalog as $$
  select exists (
    select 1 from public.ja_training_executions e
    where e.id = p_execution and ja_private.can_read_training_session(e.session_id)
  );
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'ja_training_plans','ja_training_plan_versions','ja_training_plan_exercises',
    'ja_training_sessions','ja_training_executions','ja_training_sets','ja_training_view_preferences'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role',t);
  end loop;
end;
$$;

grant select on public.ja_training_plans, public.ja_training_plan_versions, public.ja_training_plan_exercises,
  public.ja_training_sessions, public.ja_training_executions, public.ja_training_sets,
  public.ja_training_view_preferences to authenticated;

create policy ja_training_plans_read on public.ja_training_plans for select to authenticated
  using (ja_private.can_read_training_care(care_relationship_id));
create policy ja_training_versions_read on public.ja_training_plan_versions for select to authenticated
  using (ja_private.can_read_training_plan(plan_id));
create policy ja_training_plan_exercises_read on public.ja_training_plan_exercises for select to authenticated
  using (ja_private.can_read_training_version(plan_version_id));
create policy ja_training_sessions_read on public.ja_training_sessions for select to authenticated
  using (ja_private.can_read_training_plan(plan_id));
create policy ja_training_executions_read on public.ja_training_executions for select to authenticated
  using (ja_private.can_read_training_session(session_id));
create policy ja_training_sets_read on public.ja_training_sets for select to authenticated
  using (ja_private.can_read_training_execution(execution_id));

create policy ja_training_preferences_read on public.ja_training_view_preferences for select to authenticated
  using (user_id=auth.uid() and ja_private.active_user());
create policy ja_training_preferences_insert on public.ja_training_view_preferences for insert to authenticated
  with check (user_id=auth.uid() and ja_private.active_user());
create policy ja_training_preferences_update on public.ja_training_view_preferences for update to authenticated
  using (user_id=auth.uid() and ja_private.active_user())
  with check (user_id=auth.uid() and ja_private.active_user());
grant insert(user_id,panel_role,show_chart,show_table,show_absolute,show_percentage,chart_type),
  update(show_chart,show_table,show_absolute,show_percentage,chart_type,updated_at)
  on public.ja_training_view_preferences to authenticated;

-- Remover EXECUTE implícito; helpers não são APIs públicas e devem ser revisados.
revoke all on function ja_private.can_read_training_care(uuid),
  ja_private.can_read_training_plan(uuid), ja_private.can_read_training_version(uuid),
  ja_private.can_read_training_session(uuid), ja_private.can_read_training_execution(uuid)
  from public,anon,authenticated,service_role;
grant execute on function ja_private.can_read_training_care(uuid),
  ja_private.can_read_training_plan(uuid), ja_private.can_read_training_version(uuid),
  ja_private.can_read_training_session(uuid), ja_private.can_read_training_execution(uuid)
  to authenticated;

-- Sem GRANT INSERT/UPDATE/DELETE nas tabelas de treino.
-- O registro e a publicação devem ser implementados posteriormente por RPCs auditadas,
-- com validação de autor, vínculo, versão aprovada e estados.
commit;
