-- Ensaio sintético SOMENTE no contêiner descartável (postgres:17).
-- Requer fixtures auth_scaffold, existing_users, migrações de identidade,
-- propostas de histórico, escrita, idempotência e rascunho, nessa ordem.
begin;

create schema ja_draft_test;
create function ja_draft_test.assert_true(p_value boolean,p_label text)
returns void language plpgsql as $$
begin
  if p_value is distinct from true then raise exception 'FAIL: %',p_label; end if;
  raise notice 'PASS: %',p_label;
end;
$$;
create function ja_draft_test.expect_state(p_sql text,p_code text,p_label text)
returns void language plpgsql as $$
declare v_code text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_code = returned_sqlstate;
  end;
  if v_code is distinct from p_code then
    raise exception 'FAIL: % (expected %, received %)',p_label,p_code,coalesce(v_code,'success');
  end if;
  raise notice 'PASS: %',p_label;
end;
$$;
grant usage on schema ja_draft_test to authenticated;
grant execute on all functions in schema ja_draft_test to authenticated;

-- IDs reservados exclusivamente para dados sintéticos.
insert into auth.users(id,email_confirmed_at)
values ('00000000-0000-4000-8000-000000000003',now()),
       ('00000000-0000-4000-8000-000000000004',now()),
       ('00000000-0000-4000-8000-000000000005',now()),
       ('00000000-0000-4000-8000-000000000006',now());

insert into public.organizations(id,name,created_by)
values ('20000000-0000-4000-8000-000000000001','Draft test organization','00000000-0000-4000-8000-000000000001');
insert into public.organization_memberships
(id,organization_id,user_id,role,status,granted_by,reason,created_at,accepted_at)
values
('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','professional','active','00000000-0000-4000-8000-000000000001','synthetic',now(),now()),
('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000004','student','active','00000000-0000-4000-8000-000000000001','synthetic',now(),now()),
('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000006','professional','active','00000000-0000-4000-8000-000000000001','synthetic',now(),now());
insert into public.care_relationships
(id,organization_id,professional_membership_id,student_membership_id,
professional_user_id,student_user_id,requested_by,status,created_at,
professional_accepted_at,student_accepted_at,started_at)
values ('40000000-0000-4000-8000-000000000001',
'20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',
'30000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003',
'00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000003',
'active',now(),now(),now(),now());

insert into public.ja_training_plans(id,care_relationship_id,created_by,title,status)
values ('50000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',
'00000000-0000-4000-8000-000000000003','synthetic plan','active');
insert into public.ja_training_plan_versions
(id,plan_id,version_number,author_user_id,periodization_model,phase_label,status,approved_at)
values ('60000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',
1,'00000000-0000-4000-8000-000000000003','linear','synthetic','approved',now());
insert into public.ja_training_plan_exercises
(id,plan_version_id,exercise_key,variant_key,exercise_order,target_sets,target_repetitions)
values ('70000000-0000-4000-8000-000000000001',
'60000000-0000-4000-8000-000000000001','squat','free',1,3,10);

-- O PostgreSQL simula claim no papel JWT; o teste JWT real virá depois.
set local role authenticated;
select set_config('request.jwt.claims',
'{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal1"}',true);

select ja_draft_test.assert_true(
  (public.ja_training_save_draft(
    'a0000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',0,'[]'::jsonb)->>'revision')='1',
  'primeiro salvamento de rascunho vazio retorna revisao 1');

select ja_draft_test.assert_true(
  (public.ja_training_save_draft(
    'a0000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',1,
    '[{"exerciseId":"70000000-0000-4000-8000-000000000001","sets":[{"kind":"warmup","repetitions":null,"loadKg":0,"restSeconds":null,"rir":null,"rpe":null}]}]'::jsonb
  )->>'revision')='2',
  'segundo salvamento preserva valores nulos e zero');

select ja_draft_test.assert_true(
  (public.ja_training_get_draft('a0000000-0000-4000-8000-000000000001')->'executions'->0->'sets'->0->'loadKg')='0'::jsonb
  and (public.ja_training_get_draft('a0000000-0000-4000-8000-000000000001')->'executions'->0->'sets'->0->'repetitions')='null'::jsonb,
  'retomar devolve zero e null distintamente');
select ja_draft_test.assert_true(
  (select count(*)=0 from public.ja_training_sessions),
  'rascunho nao cria treino concluido');

select ja_draft_test.expect_state(
  $q$select public.ja_training_save_draft(
    'a0000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',1,'[]'::jsonb)$q$,
  '40001','revisao antiga nao sobrescreve nova');

select ja_draft_test.expect_state(
  $q$select public.ja_training_save_draft(
    'a0000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',2,
    '[{"exerciseId":"70000000-0000-4000-8000-000000000001","sets":[{"kind":"working","repetitions":"10","loadKg":null,"restSeconds":null,"rir":null,"rpe":null}]}]'::jsonb)$q$,
  '22023','texto em campo numerico e rejeitado');
select ja_draft_test.expect_state(
  $q$select public.ja_training_save_draft(
    'a0000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',2,
    '[{"exerciseId":"70000000-0000-4000-8000-000000000099","sets":[]}]'::jsonb)$q$,
  '23514','exercicio fora da versao e rejeitado');
select ja_draft_test.assert_true(
  (public.ja_training_get_draft('a0000000-0000-4000-8000-000000000001')->>'revision')='2',
  'falhas de validacao nao modificam versao');

select ja_draft_test.expect_state(
  $q$select public.ja_training_finish_draft_once(
    'a0000000-0000-4000-8000-000000000001',2,
    'b0000000-0000-4000-8000-000000000001','partial',6,null)$q$,
  '22023','nao encerra rascunho que tem somente aquecimento incompleto');

-- Sem direitos de leitura direta por PostgREST/SQL.
select ja_draft_test.expect_state(
  'select count(*) from public.ja_training_session_drafts',
  '42501','aluno nao le diretamente tabela privada');

select set_config('request.jwt.claims',
'{"sub":"00000000-0000-4000-8000-000000000005","role":"authenticated","aal":"aal1"}',true);
select ja_draft_test.expect_state(
  $q$select public.ja_training_get_draft('a0000000-0000-4000-8000-000000000001')$q$,
  '42501','terceiro nao recupera rascunho de outro aluno');
select ja_draft_test.expect_state(
  $q$select public.ja_training_save_draft(
    'a0000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',2,'[]'::jsonb)$q$,
  '42501','terceiro nao modifica rascunho alheio');

select set_config('request.jwt.claims',
'{"sub":"00000000-0000-4000-8000-000000000006","role":"authenticated","aal":"aal1"}',true);
select ja_draft_test.expect_state(
  $q$select public.ja_training_get_draft('a0000000-0000-4000-8000-000000000001')$q$,
  '42501','profissional nao vinculado nao recupera rascunho');

select set_config('request.jwt.claims',
'{"sub":"00000000-0000-4000-8000-000000000003","role":"authenticated","aal":"aal1"}',true);
select ja_draft_test.expect_state(
  $q$select public.ja_training_get_draft('a0000000-0000-4000-8000-000000000001')$q$,
  '42501','profissional titular nao se passa pelo aluno na RPC');

reset role;
-- Reavalia a versão fixa quando o profissional publica revisão mais nova.
update public.ja_training_plan_versions set status='superseded'
where id='60000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims',
'{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal1"}',true);
select ja_draft_test.assert_true(
  (public.ja_training_save_draft(
    'a0000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',2,
    '[{"exerciseId":"70000000-0000-4000-8000-000000000001","sets":[{"kind":"working","repetitions":10,"loadKg":30,"restSeconds":90,"rir":2,"rpe":8}]}]'::jsonb)->>'revision')='3',
  'rascunho existente conserva versão superseded');
select ja_draft_test.expect_state(
  $q$select public.ja_training_save_draft(
    'a0000000-0000-4000-8000-000000000002',
    '50000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',0,'[]'::jsonb)$q$,
  '23514','novo rascunho nao inicia em versao superseded');

-- Encerramento explícito com versão fixada (já superseded).
select ja_draft_test.assert_true(
  (public.ja_training_finish_draft_once(
    'a0000000-0000-4000-8000-000000000001',3,
    'b0000000-0000-4000-8000-000000000001','partial',7,'Encerrado antecipadamente')
      ->>'status')='partial',
  'aluno encerra rascunho com execucao parcial');
select ja_draft_test.assert_true(
  (select count(*)=1 from public.ja_training_sessions where status='partial'
    and plan_version_id='60000000-0000-4000-8000-000000000001'
    and session_pse=7),
  'sessao parcial preserva versao e PSE real');
select ja_draft_test.assert_true(
  (select count(*)=1 from public.ja_training_sets where kind='working' and repetitions=10 and load_kg=30),
  'gravacao final inclui somente serie executada');
select ja_draft_test.assert_true(
  (public.ja_training_finish_draft_once(
    'a0000000-0000-4000-8000-000000000001',3,
    'b0000000-0000-4000-8000-000000000001','partial',7,'Encerrado antecipadamente')
      ->>'replayed')='true',
  'repeticao identica devolve sessao ja finalizada');
select ja_draft_test.assert_true(
  (select count(*)=1 from public.ja_training_sessions),
  'idempotencia nao duplica sessoes');
select ja_draft_test.expect_state(
  $q$select public.ja_training_finish_draft_once(
    'a0000000-0000-4000-8000-000000000001',3,
    'b0000000-0000-4000-8000-000000000002','partial',7,'Encerrado antecipadamente')$q$,
  '23505','nova chave nao reabre treino encerrado');
select ja_draft_test.expect_state(
  $q$select public.ja_training_finish_draft_once(
    'a0000000-0000-4000-8000-000000000001',3,
    'b0000000-0000-4000-8000-000000000001','completed',7,null)$q$,
  '23505','mesma chave nao pode trocar intencao de encerramento');
select ja_draft_test.expect_state(
  $q$select public.ja_training_save_draft(
    'a0000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',3,'[]'::jsonb)$q$,
  '40001','treino encerrado nao pode ser alterado como rascunho');

reset role;
update public.care_relationships set status='ended',ended_at=now(),end_reason='Synthetic ending'
where id='40000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims',
'{"sub":"00000000-0000-4000-8000-000000000004","role":"authenticated","aal":"aal1"}',true);
select ja_draft_test.expect_state(
  $q$select public.ja_training_get_draft('a0000000-0000-4000-8000-000000000001')$q$,
  '42501','vinculo encerrado bloqueia recuperacao operacional');
select ja_draft_test.expect_state(
  $q$select public.ja_training_save_draft(
    'a0000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',3,'[]'::jsonb)$q$,
  '42501','vinculo encerrado bloqueia alteracao');
reset role;
rollback;
