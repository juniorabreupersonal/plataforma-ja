"""Real Auth/JWT/PostgREST tests for JA training drafts on isolated Supabase only."""
import os
import tempfile
import uuid
import time

from run import Stack, check, Failure, ROOT

PLAN = '50000000-0000-4000-8000-000000000001'
VERSION = '60000000-0000-4000-8000-000000000001'
EXERCISE = '70000000-0000-4000-8000-000000000001'
CARE = '40000000-0000-4000-8000-000000000001'
DRAFT = 'a0000000-0000-4000-8000-000000000001'


def user_id(person):
    return str(uuid.UUID(person['user']['id']))


def rpc(stack, actor, name, args):
    return stack.api('/rest/v1/rpc/' + name, actor, 'POST', args)


def denied(status, data):
    return status in (401, 403) or (status == 400 and isinstance(data, dict) and data.get('code') == '42501')


def exercise(stack):
    owner = stack.signup('draft-owner')
    professional = stack.signup('draft-professional')
    student = stack.signup('draft-student')
    other_professional = stack.signup('draft-other-professional')
    outsider = stack.signup('draft-outsider')

    for sql in [
        'supabase/migrations/202610250001_identity_foundation.sql',
        'supabase/migrations/202611140001_exclusive_owner_panels.sql',
        'supabase/proposals/202612020001_training_history_draft.sql',
        'supabase/proposals/202612020002_training_write_rpcs_draft.sql',
        'supabase/proposals/202612030001_training_idempotency_draft.sql',
        'supabase/proposals/202612040001_training_drafts_draft.sql',
        'supabase/proposals/202612090001_training_draft_finalization_draft.sql',
    ]:
        stack.sql((ROOT / sql).read_text())
    o, p, s, q = [user_id(v) for v in (owner, professional, student, other_professional)]
    stack.sql(f"""
    insert into public.organizations(id,name,created_by)
    values ('20000000-0000-4000-8000-000000000001','JWT training test','{o}');
    insert into public.organization_memberships
      (id,organization_id,user_id,role,status,granted_by,reason,created_at,accepted_at)
    values
      ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','{p}','professional','active','{o}','Synthetic test',now(),now()),
      ('30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','{s}','student','active','{o}','Synthetic test',now(),now()),
      ('30000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001','{q}','professional','active','{o}','Synthetic test',now(),now());
    insert into public.care_relationships
      (id,organization_id,professional_membership_id,student_membership_id,
       professional_user_id,student_user_id,requested_by,status,created_at,
       professional_accepted_at,student_accepted_at,started_at)
    values ('{CARE}','20000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000001',
      '30000000-0000-4000-8000-000000000002',
      '{p}','{s}','{p}','active',now(),now(),now(),now());
    insert into public.ja_training_plans(id,care_relationship_id,created_by,title,status)
    values ('{PLAN}','{CARE}','{p}','Synthetic JWT plan','active');
    insert into public.ja_training_plan_versions
      (id,plan_id,version_number,author_user_id,periodization_model,phase_label,status,approved_at)
    values ('{VERSION}','{PLAN}',1,'{p}','linear','JWT test','approved',now());
    insert into public.ja_training_plan_exercises
      (id,plan_version_id,exercise_key,variant_key,exercise_order,target_sets,target_repetitions)
    values ('{EXERCISE}','{VERSION}','squat','free',1,3,10);
    """)
    installed = stack.sql("select count(*) from pg_proc where pronamespace='public'::regnamespace and proname in ('ja_training_save_draft','ja_training_get_draft','ja_training_finish_draft_once');").stdout.strip()
    check(installed == '3', 'três RPCs instaladas no Supabase descartável')
    stack.sql("notify pgrst, 'reload schema';")
    ready = False
    for _ in range(30):
        status, data, _ = rpc(stack, outsider, 'ja_training_save_draft', {
            'p_draft': DRAFT, 'p_plan': PLAN, 'p_plan_version': VERSION,
            'p_expected_revision': 0, 'p_executions': []
        })
        if not (status == 404 and isinstance(data, dict) and data.get('code') == 'PGRST202'):
            ready = True
            break
        time.sleep(0.5)
    check(ready, 'catálogo RPC do PostgREST atualizado antes da validação JWT')

    finish_args = {
        'p_draft': DRAFT, 'p_expected_revision': 2,
        'p_request_id': 'b0000000-0000-4000-8000-000000000001',
        'p_end_status': 'partial', 'p_session_pse': 7,
        'p_ending_note': 'Synthetic early ending'
    }
    finish_ready = False
    for _ in range(30):
        code, response, _ = rpc(stack, outsider, 'ja_training_finish_draft_once', finish_args)
        if not (code == 404 and isinstance(response, dict) and response.get('code') == 'PGRST202'):
            finish_ready = True
            break
        time.sleep(0.5)
    check(finish_ready, 'RPC de finalização disponível no catálogo PostgREST')

    payload = {
        'p_draft': DRAFT, 'p_plan': PLAN, 'p_plan_version': VERSION,
        'p_expected_revision': 0, 'p_executions': []
    }
    for actor in (owner, professional, other_professional, outsider):
        status, data, _ = rpc(stack, actor, 'ja_training_save_draft', payload)
        check(denied(status, data), 'JWT não autorizado não salva treino de outro aluno (HTTP '+str(status)+', code '+str(data.get('code') if isinstance(data, dict) else None)+')')
    status, saved, _ = rpc(stack, student, 'ja_training_save_draft', payload)
    check(status == 200 and saved['revision'] == 1 and saved['executions'] == [],
          'aluno autenticado cria rascunho vazio por RPC')

    for actor in (owner, professional, other_professional, outsider):
        status, data, _ = rpc(stack, actor, 'ja_training_get_draft', {'p_draft': DRAFT})
        check(denied(status, data), 'JWT não autorizado não recupera rascunho alheio')

    partial = [{
        'exerciseId': EXERCISE,
        'sets': [{
            'kind': 'warmup', 'repetitions': None, 'loadKg': 0,
            'restSeconds': None, 'rir': None, 'rpe': None,
        }]
    }]
    second = {**payload, 'p_expected_revision': 1, 'p_executions': partial}
    status, saved, _ = rpc(stack, student, 'ja_training_save_draft', second)
    check(status == 200 and saved['revision'] == 2, 'aluno grava progresso parcial')
    status, loaded, _ = rpc(stack, student, 'ja_training_get_draft', {'p_draft': DRAFT})
    check(status == 200 and loaded['revision'] == 2
          and loaded['executions'][0]['sets'][0]['loadKg'] == 0
          and loaded['executions'][0]['sets'][0]['repetitions'] is None,
          'retomada recupera série parcial preservando null e zero')

    status, conflict, _ = rpc(stack, student, 'ja_training_save_draft', second)
    check(status >= 400 and isinstance(conflict, dict) and conflict.get('code') == '40001',
          'revisão antiga rejeitada pelo SQLSTATE 40001 sem sobrescrita')
    status, _, _ = stack.api('/rest/v1/ja_training_session_drafts?select=*', student)
    check(status in (401, 403), 'JWT do aluno não acessa diretamente tabela privada')

    check(stack.rows('ja_training_sessions', student) == [],
          'rascunho não gera sessão concluída')
    stack.sql(f"""update public.ja_training_plan_versions
       set status='superseded' where id='{VERSION}';""")
    status, invalid, _ = rpc(stack, student, 'ja_training_finish_draft_once', finish_args)
    check(status >= 400 and isinstance(invalid, dict) and invalid.get('code') == '22023',
          'sessão com aquecimento incompleto não pode ser encerrada')
    completed_sets = [{
        'exerciseId': EXERCISE,
        'sets': [{'kind':'working','repetitions':10,'loadKg':30,
                  'restSeconds':90,'rir':2,'rpe':8}]
    }]
    status, saved, _ = rpc(stack, student, 'ja_training_save_draft',
                            {**payload, 'p_expected_revision': 2, 'p_executions': completed_sets})
    check(status == 200 and saved['revision'] == 3,
          'versão superseded é preservada no rascunho existente')
    status, _, _ = rpc(stack, student, 'ja_training_save_draft',
                        {**payload, 'p_draft': str(uuid.uuid4()), 'p_expected_revision': 0})
    check(status in (400, 409), 'novo rascunho não usa prescrição substituída')

    finish_args = {**finish_args, 'p_expected_revision': 3}
    for actor in (owner, professional, other_professional, outsider):
        status, response, _ = rpc(stack, actor, 'ja_training_finish_draft_once', finish_args)
        check(denied(status, response), 'encerramento rejeita JWT de usuário não autorizado')
    status, closed, _ = rpc(stack, student, 'ja_training_finish_draft_once', finish_args)
    check(status == 200 and closed['status'] == 'partial' and closed['replayed'] is False,
          'aluno encerra uma sessão parcialmente executada')
    session_id = closed['sessionId']
    status, replay, _ = rpc(stack, student, 'ja_training_finish_draft_once', finish_args)
    check(status == 200 and replay['sessionId'] == session_id and replay['replayed'] is True,
          'mesma chave recupera sessão sem duplicação')
    completed = stack.rows('ja_training_sessions', student)
    check(len(completed) == 1 and completed[0]['id'] == session_id
          and completed[0]['status'] == 'partial' and completed[0]['plan_version_id'] == VERSION,
          'sessão parcial final conserva prescrição original')
    recorded = stack.rows('ja_training_sets', student)
    check(len(recorded) == 1 and recorded[0]['repetitions'] == 10,
          'histórico final só contém série efetivamente executada')
    status, changed, _ = rpc(stack, student, 'ja_training_finish_draft_once',
                             {**finish_args, 'p_end_status': 'completed', 'p_ending_note': None})
    check(status >= 400 and isinstance(changed, dict) and changed.get('code') == '23505',
          'mesma chave não muda status da conclusão')
    check(len(stack.rows('ja_training_sessions', student)) == 1,
          'replay incompatível não cria outra sessão')
    status, _, _ = rpc(stack, student, 'ja_training_save_draft',
                        {**payload, 'p_expected_revision': 3})
    check(status >= 400, 'não permite reabrir rascunho encerrado')

    stack.sql(f"""update public.care_relationships
       set status='ended',ended_at=now(),end_reason='Synthetic ending'
       where id='{CARE}';""")
    status, _, _ = rpc(stack, student, 'ja_training_get_draft', {'p_draft': DRAFT})
    check(status in (401, 403), 'vínculo encerrado impede retomada operacional')
    status, _, _ = rpc(stack, student, 'ja_training_save_draft',
                       {**payload, 'p_expected_revision': 3})
    check(status in (401, 403), 'vínculo encerrado impede alteração')


def main():
    if os.environ.get('GITHUB_ACTIONS') != 'true':
        raise Failure('Executor autorizado somente no GitHub Actions descartável')
    with tempfile.TemporaryDirectory(prefix='ja-drafts-integration-') as work:
        stack = Stack(work)
        try:
            stack.start()
            exercise(stack)
        finally:
            stopped = stack.cli('stop', '--no-backup', required=False)
            if stopped.returncode:
                raise Failure('Limpeza do Supabase local não concluída')
        print('::notice title=JA drafts::Testes JWT em Supabase isolado concluídos', flush=True)


if __name__ == '__main__':
    try:
        main()
    except Failure as exc:
        print('::error title=JA drafts::' + str(exc), flush=True)
        raise SystemExit(1)
    except Exception:
        print('::error title=JA drafts::Erro inesperado; detalhes omitidos', flush=True)
        raise SystemExit(1)
