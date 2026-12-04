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

def submit_session(stack, actor, payload):
    return stack.api('/rest/v1/rpc/ja_training_record_session_once', actor, 'POST',
      {**payload, 'p_request_id':str(uuid.uuid4())})

def journey_snapshot(stack, actor, care_id):
    """Obtém somente os resumos via JWT/RLS do titular, sem service role."""
    status, care, _=stack.api('/rest/v1/care_relationships?select=id,status&' +
      'id=eq.' + care_id, actor)
    check(status==200 and isinstance(care,list),'leitura de vínculo via JWT')
    status, intake, _=stack.api('/rest/v1/ja_intake_submissions?select=care_relationship_id,status&' +
      'care_relationship_id=eq.' + care_id,actor)
    check(status==200 and isinstance(intake,list),'leitura de estado de triagem via JWT')
    status, plans, _=stack.api('/rest/v1/ja_training_plans?select=id,care_relationship_id,status&' +
      'care_relationship_id=eq.' + care_id,actor)
    check(status==200 and isinstance(plans,list),'leitura de prescrição via JWT')
    plan_ids={p['id'] for p in plans}
    status, sessions, _=stack.api('/rest/v1/ja_training_sessions?select=id,plan_id,status',actor)
    check(status==200 and isinstance(sessions,list),'leitura de execuções via JWT')
    return {
      'care':care,'triage':intake,'plans':plans,
      'completed':len([x for x in sessions if x['plan_id'] in plan_ids and x['status']=='completed'])
    }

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
    stack.sql((ROOT / 'supabase/proposals/202612020002_training_write_rpcs_draft.sql').read_text())
    stack.sql((ROOT / 'supabase/proposals/202612030001_training_idempotency_draft.sql').read_text())
    stack.sql((ROOT / 'supabase/proposals/202612030002_intake_consent_draft.sql').read_text())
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

    status, _, _=stack.api('/rest/v1/rpc/ja_training_record_session',student,'POST',
      {'p_plan':'50000000-0000-4000-8000-000000000001',
       'p_executions':[], 'p_session_pse':None})
    check(status in (401,403),'RPC antiga não está exposta ao aluno autenticado')

    # Marco 1: vínculo ativo e prescrição sintética pré-existente sem triagem.
    # O histórico legado NÃO é uma autorização para prescrever sem avaliação.
    care_id='40000000-0000-4000-8000-000000000001'
    initial=journey_snapshot(stack,student,care_id)
    check(len(initial['care'])==1 and initial['care'][0]['status']=='active',
      'marco 1: aluno autenticado vê vínculo ativo')
    check(initial['triage']==[],'marco 1: nenhuma triagem consta como realizada')
    check(len(initial['plans'])==1 and initial['completed']==1,
      'marco 1: histórico legado visível sem fingir que a triagem foi feita')
    outsider_journey=journey_snapshot(stack,outsider,care_id)
    check(outsider_journey['care']==[] and outsider_journey['triage']==[]
      and outsider_journey['plans']==[] and outsider_journey['completed']==0,
      'marco 1: terceiro não obtém status de vínculo nem histórico alheio')

    # Etapa 01 JA — consentimento, triagem e análise somente de participantes.
    intake_answers={'goal':'hipertrofia','experience':'retornando','availableDays':3,
      'sessionMinutes':60,'equipment':'academia','painOrLimitation':'nao',
      'medicalFollowup':'nao','recentSymptoms':'nao'}
    intake_payload={'p_care':'40000000-0000-4000-8000-000000000001',
      'p_answers':intake_answers,'p_consent':True}
    status, _, _=stack.api('/rest/v1/rpc/ja_intake_submit',student,'POST',{**intake_payload,'p_consent':False})
    check(status in (400,401,403),'triagem sem consentimento deve falhar')
    status, _, _=stack.api('/rest/v1/rpc/ja_intake_submit',professional,'POST',intake_payload)
    check(status in (400,401,403),'profissional não envia em nome do aluno')
    status, _, _=stack.api('/rest/v1/rpc/ja_intake_submit',outsider,'POST',intake_payload)
    check(status in (400,401,403),'terceiro não envia triagem de outro aluno')
    status, intake_id, _=stack.api('/rest/v1/rpc/ja_intake_submit',student,'POST',intake_payload)
    check(status==200 and isinstance(intake_id,str),'aluno autorizado registra triagem consentida')
    status, _, _=stack.api('/rest/v1/rpc/ja_intake_submit',student,'POST',intake_payload)
    check(status in (400,409),'envio duplicado do mesmo formulário é rejeitado')
    check(len(stack.rows('ja_intake_submissions',student))==1,'aluno consulta sua triagem')
    check(len(stack.rows('ja_intake_submissions',professional))==1,'profissional vinculado consulta triagem')
    check(stack.rows('ja_intake_submissions',outsider)==[],'terceiro não consulta triagem sensível')
    check(stack.rows('ja_intake_submissions',other_professional)==[],'outro profissional não consulta triagem')
    review={'p_intake':intake_id,'p_status':'additional_information_needed','p_review_note':'Synthetic: more context required'}
    status, _, _=stack.api('/rest/v1/rpc/ja_intake_review',student,'POST',review)
    check(status in (400,401,403),'aluno não revisa tecnicamente a própria triagem')
    status, _, _=stack.api('/rest/v1/rpc/ja_intake_review',other_professional,'POST',review)
    check(status in (400,401,403),'profissional sem vínculo não revisa triagem')
    status, _, _=stack.api('/rest/v1/rpc/ja_intake_review',professional,'POST',review)
    check(status==204,'profissional vinculado registra análise')
    status, reviewed, _=stack.api('/rest/v1/ja_intake_submissions?select=status,review_note',student)
    check(status==200 and len(reviewed)==1 and reviewed[0]['status']=='additional_information_needed',
      'aluno acompanha estado da triagem no ambiente protegido')

    # Marco 2: situação da triagem revisada, sem inferir aptidão clínica.
    reviewed_status=journey_snapshot(stack,student,care_id)
    check(len(reviewed_status['triage'])==1 and
      reviewed_status['triage'][0]['status']=='additional_information_needed',
      'marco 2: solicitação de informações complementares permanece pendente')
    reviewed_professional=journey_snapshot(stack,professional,care_id)
    check(len(reviewed_professional['triage'])==1,
      'marco 2: profissional vinculado consulta apenas estado da triagem')
    check(journey_snapshot(stack,other_professional,care_id)['triage']==[],
      'marco 2: profissional sem vínculo não descobre estado sensível')

    # Jornada nova: profissional cria, aprova; aluno executa; terceiros são bloqueados.
    care_id='40000000-0000-4000-8000-000000000001'
    exercises=[{'exerciseKey':'squat','variantKey':'free','sets':3,'repetitions':10,
                'loadKg':20,'restSeconds':90}]
    draft={'p_care':care_id,'p_title':'Plano de teste','p_model':'undulating_weekly',
           'p_phase':'Recuperação planejada','p_exercises':exercises}
    status, _, _=stack.api('/rest/v1/rpc/ja_training_create_plan',student,'POST',draft)
    check(status in (401,403),'aluno não prescreve treino')
    status, _, _=stack.api('/rest/v1/rpc/ja_training_create_plan',other_professional,'POST',draft)
    check(status in (401,403),'profissional sem vínculo não cria plano')
    status, _, _=stack.api('/rest/v1/rpc/ja_training_create_plan',owner,'POST',draft)
    check(status in (401,403),'admin sem vínculo não cria plano')
    status, plan_id, _=stack.api('/rest/v1/rpc/ja_training_create_plan',professional,'POST',draft)
    check(status==200 and isinstance(plan_id,str) and bool(uuid.UUID(plan_id)), 'profissional cria rascunho pelo RPC')
    approve={'p_plan':plan_id}
    status, _, _=stack.api('/rest/v1/rpc/ja_training_approve_plan',student,'POST',approve)
    check(status in (401,403),'aluno não aprova prescrição')
    status, _, _=stack.api('/rest/v1/rpc/ja_training_approve_plan',professional,'POST',approve)
    check(status==204,'profissional aprova plano com versão auditada')
    status, _, _=stack.api('/rest/v1/rpc/ja_training_approve_plan',professional,'POST',approve)
    check(status in (400,403,409),'aprovação duplicada é rejeitada')
    # Marco 3: após aprovação explícita, o plano torna-se ativo.
    prescribed=journey_snapshot(stack,student,care_id)
    check(len([p for p in prescribed['plans'] if p['status']=='active'])==1,
      'marco 3: prescrição ativa somente após aprovação profissional')
    status, current, _=stack.api('/rest/v1/ja_training_plan_exercises?select=id,plan_version_id',student)
    check(status==200 and len(current)==2,'aluno vê exercício prescrito novo e anterior')
    new_id=next(row['id'] for row in current if row['id']!='70000000-0000-4000-8000-000000000001')
    execution=[{'exerciseId':new_id,'sets':[{'kind':'working','repetitions':10,'loadKg':25,
                                              'restSeconds':90,'rir':2,'rpe':8}]}]
    entry={'p_plan':plan_id,'p_executions':execution,'p_session_pse':7}
    status, _, _=submit_session(stack,professional,entry)
    check(status in (401,403),'profissional não se passa pelo aluno para registrar treino')
    status, _, _=submit_session(stack,outsider,entry)
    check(status in (401,403),'terceiro não registra treino')
    status, session_id, _=submit_session(stack,student,entry)
    check(status==200 and isinstance(session_id,str) and bool(uuid.UUID(session_id)),
          'aluno registra sessão com séries e PSE')
    # Marco 4: uma sessão concluída atualiza o resumo da jornada.
    after_training=journey_snapshot(stack,student,care_id)
    check(after_training['completed']==initial['completed']+1,
      'marco 4: treino concluído aparece no histórico autorizado')
    check(journey_snapshot(stack,outsider,care_id)['completed']==0,
      'marco 4: terceiro não obtém indicador de treino concluído')
    status, row, _=stack.api('/rest/v1/ja_training_sets?select=repetitions,load_kg',student)
    check(status==200 and len(row)==2 and any(float(x['load_kg'])==25 for x in row),
          'séries reais ficam visíveis exclusivamente ao aluno/profissional')
    bad_entry={'p_plan':plan_id,'p_executions':[{'exerciseId':'70000000-0000-4000-8000-000000000001',
      'sets':[{'kind':'working','repetitions':10,'loadKg':50}]}], 'p_session_pse':7}
    status, _, _=submit_session(stack,student,bad_entry)
    check(status in (400,403,409),'exercício de versão diferente é rejeitado sem gravação parcial')
    audit_count=stack.sql("select count(*) from public.audit_events where target_type like 'ja_training_%';").stdout.strip()
    check(int(audit_count)>=3,'aprovação, criação e execução produzem auditoria')
    total_before=len(stack.rows('ja_training_sessions',student))
    status, _, _=submit_session(stack,student,
      {**entry,'p_session_pse':11})
    check(status in (400,403,409),'PSE inválida é rejeitada')
    check(len(stack.rows('ja_training_sessions',student))==total_before,'registro inválido não cria sessão')

    # Repetir envio com mesma chave retorna a mesma sessão sem duplicá-la.
    request_key=str(uuid.uuid4())
    once={**entry,'p_request_id':request_key}
    before_once=len(stack.rows('ja_training_sessions',student))
    status, once_id, _=stack.api('/rest/v1/rpc/ja_training_record_session_once',student,'POST',once)
    check(status==200 and isinstance(once_id,str),'primeiro envio idempotente é gravado')
    status, repeated_id, _=stack.api('/rest/v1/rpc/ja_training_record_session_once',student,'POST',once)
    check(status==200 and repeated_id==once_id,'mesma chave retorna sessão original')
    check(len(stack.rows('ja_training_sessions',student))==before_once+1,'retentativa não cria segunda sessão')
    status, _, _=stack.api('/rest/v1/rpc/ja_training_record_session_once',student,'POST',{**once,'p_session_pse':9})
    check(status in (400,403,409),'mesma chave com conteúdo alterado é recusada')
    check(len(stack.rows('ja_training_sessions',student))==before_once+1,'reutilização indevida não altera histórico')
    status, _, _=stack.api('/rest/v1/rpc/ja_training_record_session_once',outsider,'POST',once)
    check(status in (401,403),'terceiro não obtém confirmação por repetir chave')
    status, _, _=stack.api('/rest/v1/rpc/ja_training_record_session_once',student,'POST',{**once,'p_request_id':None})
    check(status in (400,403),'chave ausente é rejeitada')

    # Diário completo: dois exercícios, três séries, uma sessão transacional.
    multi_draft={**draft,'p_title':'Diario multi-exercicio','p_exercises':[
      {'exerciseKey':'row','variantKey':'cable','sets':2,'repetitions':8,'loadKg':30,'restSeconds':90},
      {'exerciseKey':'curl','variantKey':'dumbbell','sets':1,'repetitions':12,'loadKg':10,'restSeconds':60}]}
    status, multi_plan, _=stack.api('/rest/v1/rpc/ja_training_create_plan',professional,'POST',multi_draft)
    check(status==200 and isinstance(multi_plan,str),'profissional cria plano com dois exercícios')
    status, _, _=stack.api('/rest/v1/rpc/ja_training_approve_plan',professional,'POST',{'p_plan':multi_plan})
    check(status==204,'profissional aprova plano de dois exercícios')
    status, versions, _=stack.api('/rest/v1/ja_training_plan_versions?plan_id=eq.'+multi_plan+'&select=id',student)
    check(status==200 and len(versions)==1,'versão única aprovada de plano composto')
    status, parts, _=stack.api('/rest/v1/ja_training_plan_exercises?plan_version_id=eq.'+versions[0]['id']+'&select=id,exercise_order',student)
    check(status==200 and len(parts)==2,'dois exercícios visíveis via RLS')
    parts.sort(key=lambda ex:ex['exercise_order'])
    composite={'p_plan':multi_plan,'p_session_pse':8,'p_executions':[
      {'exerciseId':parts[0]['id'],'sets':[
        {'kind':'warmup','repetitions':12,'loadKg':15,'restSeconds':60},
        {'kind':'working','repetitions':8,'loadKg':30,'restSeconds':90,'rir':2,'rpe':8}]},
      {'exerciseId':parts[1]['id'],'sets':[
        {'kind':'working','repetitions':12,'loadKg':10,'restSeconds':60,'rir':2,'rpe':7}]}]}
    status, recorded, _=submit_session(stack,student,composite)
    check(status==200 and isinstance(recorded,str),'aluno grava sessão composta em uma operação')
    status, executions, _=stack.api('/rest/v1/ja_training_executions?session_id=eq.'+recorded+'&select=id,performed_order',student)
    check(status==200 and len(executions)==2,'sessão contém dois exercícios')
    status, sets, _=stack.api('/rest/v1/ja_training_sets?select=execution_id,kind,repetitions,load_kg',student)
    composite_ids={row['id'] for row in executions}
    matching=[x for x in sets if x['execution_id'] in composite_ids]
    check(status==200 and len(matching)==3,'sessão preserva três séries e aquecimento')
    before_count=len(stack.rows('ja_training_sessions',student))
    invalid={**composite,'p_executions':[
      composite['p_executions'][0],
      {'exerciseId':parts[1]['id'],'sets':[{'kind':'working','repetitions':-1,'loadKg':10}]}]}
    status, _, _=submit_session(stack,student,invalid)
    check(status in (400,403,409),'falha na segunda execução é rejeitada')
    check(len(stack.rows('ja_training_sessions',student))==before_count,
          'falha no fim da sessão não grava exercícios anteriores parcialmente')

    stack.sql("""update public.care_relationships
      set status='ended',ended_at=now(),end_reason='Synthetic completed'
      where id='40000000-0000-4000-8000-000000000001';""")
    # Marco 5: encerramento do vínculo revoga leitura do profissional, mas
    # mantém para o aluno o histórico permitido em sua própria conta.
    after_close=journey_snapshot(stack,professional,care_id)
    check(len(after_close['care'])==1 and after_close['care'][0]['status']=='ended'
      and after_close['triage']==[] and after_close['plans']==[]
      and after_close['completed']==0,
      'marco 5: vínculo encerrado permanece como histórico, sem dados assistenciais ao profissional')
    student_after_close=journey_snapshot(stack,student,care_id)
    check(len(student_after_close['triage'])==1 and student_after_close['completed']>=2,
      'marco 5: aluno conserva seu histórico autorizado após encerramento')
    check(stack.rows('ja_training_plans',professional) == [],'profissional perde acesso após encerramento')
    check(len(stack.rows('ja_training_plans',student)) == 3,'aluno mantém histórico após encerramento')
    status, _, _=submit_session(stack,student,entry)
    check(status in (401,403),'vínculo encerrado impede novas execuções')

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
