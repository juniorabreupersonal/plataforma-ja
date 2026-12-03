-- Testes apenas em PostgreSQL descartável com Auth simulado.
-- As afirmações abaixo não substituem JWT real/PostgREST.
begin;
create schema ja_training_test;
create function ja_training_test.assert_true(ok boolean, name text) returns void
language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'FAIL: %',name; end if;
  raise notice 'PASS: %',name;
end;
$$;
create function ja_training_test.expect_denied(statement text, name text) returns void
language plpgsql as $$
declare code text;
begin
  begin execute statement; exception when others then get stacked diagnostics code = returned_sqlstate; end;
  if code is distinct from '42501' then raise exception 'FAIL: %, got %',name,coalesce(code,'success'); end if;
  raise notice 'PASS: %',name;
end;
$$;
grant usage on schema ja_training_test to authenticated;
grant execute on all functions in schema ja_training_test to authenticated;

insert into auth.users(id,email_confirmed_at)
values
 ('00000000-0000-4000-8000-000000000003',now()),
 ('00000000-0000-4000-8000-000000000004',now()),
 ('00000000-0000-4000-8000-000000000005',now()),
 ('00000000-0000-4000-8000-000000000006',now());

insert into public.organizations(id,name,created_by)
values ('20000000-0000-4000-8000-000000000001','Organizacao sintetica','00000000-0000-4000-8000-000000000001');
insert into public.organization_memberships(id,organization_id,user_id,role,status,granted_by,reason,created_at,accepted_at)
values
 ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','professional','active','00000000-0000-4000-8000-000000000001','Teste autorizado',now(),now()),
 ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004','student','active','00000000-0000-4000-8000-000000000001','Teste autorizado',now(),now()),
 ('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000006','professional','active','00000000-0000-4000-8000-000000000001','Teste autorizado',now(),now());

insert into public.care_relationships(
 id,organization_id,professional_membership_id,student_membership_id,
 professional_user_id,student_user_id,requested_by,status,created_at,
 professional_accepted_at,student_accepted_at,started_at)
values(
 '40000000-0000-4000-8000-000000000001',
 '20000000-0000-4000-8000-000000000001',
 '30000000-0000-4000-8000-000000000001',
 '30000000-0000-4000-8000-000000000002',
 '00000000-0000-4000-8000-000000000003',
 '00000000-0000-4000-8000-000000000004',
 '00000000-0000-4000-8000-000000000003',
 'active',now(),now(),now(),now());

insert into public.ja_training_plans(id,care_relationship_id,created_by,title)
values('50000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',
 '00000000-0000-4000-8000-000000000003','Plano sintético');
insert into public.ja_training_plan_versions(id,plan_id,version_number,author_user_id,periodization_model,phase_label,status,approved_at)
values('60000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',
 1,'00000000-0000-4000-8000-000000000003','undulating_weekly','Recuperacao','approved',now());
insert into public.ja_training_plan_exercises(id,plan_version_id,exercise_key,variant_key,exercise_order,target_sets,target_repetitions)
values('70000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001',
 'agachamento','livre',1,3,10);
insert into public.ja_training_sessions(id,plan_id,plan_version_id,planned_for,status)
values('80000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',
 '60000000-0000-4000-8000-000000000001',current_date,'completed');
insert into public.ja_training_executions(id,session_id,plan_version_id,plan_exercise_id,performed_order)
values('90000000-0000-4000-8000-000000000001',
 '80000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001',
 '70000000-0000-4000-8000-000000000001',1);
insert into public.ja_training_sets(execution_id,ordinal,kind,repetitions,load_kg)
values('90000000-0000-4000-8000-000000000001',1,'working',10,20);

-- Dono da plataforma: identidade 1 sem vínculo não ganha acesso assistencial.
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal2"}',true);
select ja_training_test.assert_true((select count(*)=0 from public.ja_training_plans),'administrador sem vínculo não lê plano');

-- Terceiro, inclusive profissional de mesma organização, não lê dados privados.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000006","role":"authenticated","aal":"aal1"}',true);
select ja_training_test.assert_true((select count(*)=0 from public.ja_training_plans),'outro profissional não lê aluno');
select ja_training_test.assert_true((select count(*)=0 from public.ja_training_sets),'outro profissional não lê séries');
select ja_training_test.expect_denied(
  $q$insert into public.ja_training_sessions(plan_id,plan_version_id) values('50000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001')$q$,
  'autenticado não grava sessão diretamente');

-- Profissional titular do vínculo ativo.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}',true);
select ja_training_test.assert_true((select count(*)=1 from public.ja_training_plans),'profissional com vínculo ativo lê plano');
select ja_training_test.assert_true((select count(*)=1 from public.ja_training_sets),'profissional com vínculo ativo lê séries');

-- Aluno tem acesso ao próprio histórico.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal1"}',true);
select ja_training_test.assert_true((select count(*)=1 from public.ja_training_plans),'aluno lê seu histórico');
select ja_training_test.assert_true((select count(*)=1 from public.ja_training_sets),'aluno lê suas séries');
insert into public.ja_training_view_preferences(user_id,panel_role,show_table)
values('00000000-0000-4000-8000-000000000004','student',true);
select ja_training_test.assert_true((select count(*)=1 from public.ja_training_view_preferences),'aluno lê própria preferência');
select ja_training_test.expect_denied(
  $q$insert into public.ja_training_view_preferences(user_id,panel_role) values('00000000-0000-4000-8000-000000000005','student')$q$,
  'aluno não cria preferência de outra pessoa');

-- Terceiro não lê preferências pessoais.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000005","role":"authenticated","aal":"aal1"}',true);
select ja_training_test.assert_true((select count(*)=0 from public.ja_training_plans),'terceiro não lê plano');
select ja_training_test.assert_true((select count(*)=0 from public.ja_training_view_preferences),'terceiro não lê preferências');

-- Encerrar vínculo deve retirar acesso do profissional, não do aluno.
reset role;
update public.care_relationships set status='ended',ended_at=now(),end_reason='Fim do ensaio'
where id='40000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}',true);
select ja_training_test.assert_true((select count(*)=0 from public.ja_training_plans),'profissional perde leitura após encerramento');
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal1"}',true);
select ja_training_test.assert_true((select count(*)=1 from public.ja_training_plans),'aluno mantém histórico após encerramento');
reset role;
rollback;
