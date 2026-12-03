"""Treino JA: validação Supabase local com Auth, JWT e PostgREST reais, sem destino remoto."""
from pathlib import Path
import os
import re
import tempfile
import uuid

from run import Stack, check, Failure, ROOT

def safe_uuid(session):
    value = session['user']['id']
    return str(uuid.UUID(value))

def exercise(stack):
    owner = stack.signup('training-owner')
    professional = stack.signup('training-professional')
    other_professional = stack.signup('training-other-professional')
    student = stack.signup('training-student')
    outsider = stack.signup('training-outsider')
    people = [owner, professional, other_professional, student, outsider]

    stack.sql((ROOT / 'supabase/migrations/202610250001_identity_foundation.sql').read_text())
    stack.sql((ROOT / 'supabase/migrations/202611140001_exclusive_owner_panels.sql').read_text())
    stack.sql((ROOT / 'supabase/proposals/202612020001_training_history_draft.sql').read_text())
    stack.sql("notify pgrst, 'reload schema';")
    # Os UUIDs vêm do Auth real e são convertidos/validados como UUID antes de usar SQL.
    o,p,q,s,x = map(safe_uuid,people)
    # Todas as linhas de fixture são criadas somente no PostgreSQL descartável local.
    fixtures = f"""
    insert into public.organizations(id,name,created_by)
    values('20000000-0000-4000-8000-000000000001','Training example','{o}');
    insert into public.organization_memberships(id,organization_id,user_id,role,status,granted_by,reason,created_at,accepted_at)
    values
      ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','{p}','professional','active','{o}','Synthetic fixture',now(),now()),
      ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','{s}','student','active','{o}','Synthetic fixture',now(),now()),
      ('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001','{q}','professional','active','{o}','Synthetic fixture',now(),now());
    insert into public.care_relationships(id,organization_id,professional_membership_id,student_membership_id,
      professional_user_id,student_user_id,requested_by,status,professional_accepted_at,student_accepted_at,started_at)
    values('40000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002',
      '{p}','{s}','{p}','active',now(),now(),now());
    insert into public.ja_training_plans(id,care_relationship_id,created_by,title)
    values('50000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','{p}','Demo plan');
    insert into public.ja_training_plan_versions(id,plan_id,version_number,author_user_id,periodization_model,phase_label,status,approved_at)
    values('60000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',1,'{p}','undulating_weekly','Synthetic recovery','approved',now());
    insert into public.ja_training_plan_exercises(id,plan_version_id,exercise_key,variant_key,exercise_order,target_sets,target_repetitions,target_load_kg)
    values('70000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000001','squat','free',1,3,10,20);
    insert into public.ja_training_sessions(id,plan_id,plan_version_id,status)
    values('80000000-0000-4000-8000-000000000001','50000000-0000-4000-8000-000000000001',
      '60000000-0000-4000-8000-000000000001','completed');
    insert into public.ja_training_executions(id,session_id,plan_version_id,plan_exercise_id,performed_order)
    values('90000000-0000-4000-8000-000000000001','80000000-0000-4000-8000-000000000001',
      '60000000-0000-4000-8000-000000000001','70000000-0000-4000-8000-000000000001',1);
    insert into public.ja_training_sets(execution_id,ordinal,kind,repetitions,load_kg)
    values('90000000-0000-4000-8000-000000000001',1,'working',10,20);
    """
    stack.sql(fixtures)

    # PostgREST deve usar o JWT do Auth emitido na sessão verificada.
    for table in ['ja_training_plans','ja_training_plan_versions','ja_training_plan_exercises',
                  'ja_training_sessions','ja_training_executions','ja_training_sets']:
        check(len(stack.rows(table,professional)) == 1, f'profissional do vínculo acessa {table}')
        check(len(stack.rows(table,student)) == 1, f'aluno titular acessa {table}')
        check(stack.rows(table,other_professional) == [], f'profissional sem vínculo não acessa {table}')
        check(stack.rows(table,outsider) == [], f'terceiro não acessa {table}')
        check(stack.rows(table,owner) == [], f'outro usuário sem vínculo não acessa {table}')

    status, _, _ = stack.api('/rest/v1/ja_training_sessions', student, 'POST',
      {'plan_id':'50000000-0000-4000-8000-000000000001',
       'plan_version_id':'60000000-0000-4000-8000-000000000001'})
    check(status in (401,403), 'aluno não grava sessão diretamente por PostgREST')

    pref = {'user_id':s,'panel_role':'student','show_table':True}
    status, _, _ = stack.api('/rest/v1/ja_training_view_preferences',student,'POST',pref)
    check(status in (200,201,204), 'aluno pode salvar preferência própria')
    check(len(stack.rows('ja_training_view_preferences',student)) == 1,'aluno vê preferência própria')
    check(stack.rows('ja_training_view_preferences',professional) == [],'profissional não lê preferência pessoal do aluno')
    status, _, _ = stack.api('/rest/v1/ja_training_view_preferences',outsider,'POST',pref)
    check(status in (401,403), 'terceiro não altera preferência do aluno')

    stack.sql("""update public.care_relationships
      set status='ended',ended_at=now(),end_reason='Synthetic completed'
      where id='40000000-0000-4000-8000-000000000001';""")
    check(stack.rows('ja_training_plans',professional) == [],'profissional perde acesso após encerramento')
    check(len(stack.rows('ja_training_plans',student)) == 1,'aluno mantém histórico após encerramento')

def main():
    if os.environ.get('GITHUB_ACTIONS') != 'true':
        raise Failure('Executor autorizado somente em GitHub Actions descartável')
    with tempfile.TemporaryDirectory(prefix='ja-training-integration-') as work:
        stack=Stack(work)
        try:
            stack.start()
            exercise(stack)
        finally:
            stopped=stack.cli('stop','--no-backup',required=False)
            if stopped.returncode:
                raise Failure('Limpeza do Supabase descartável não foi concluída')
        print('::notice title=JA training::Supabase local com JWT e RLS passou; sem integração remota',flush=True)

if __name__ == '__main__':
    main()
