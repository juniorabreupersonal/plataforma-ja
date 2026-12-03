import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Testes estáticos complementares; NÃO validam execução SQL, RLS real ou PostgreSQL.
const sql=readFileSync(new URL("../../supabase/proposals/202612020001_training_history_draft.sql",import.meta.url),"utf8");
const tables=[
"ja_training_plans","ja_training_plan_versions","ja_training_plan_exercises",
"ja_training_sessions","ja_training_executions","ja_training_sets","ja_training_view_preferences"
];
test("proposta define as sete tabelas de domínio e ligações históricas",()=>{
  for(const name of tables) assert.match(sql,new RegExp("create table public\\."+name+" \\(","i"));
  assert.match(sql,/unique \(plan_id, version_number\)/i);
  assert.match(sql,/foreign key \(plan_version_id,plan_id\)/i);
  assert.match(sql,/foreign key \(session_id,plan_version_id\)/i);
  assert.match(sql,/foreign key \(plan_exercise_id,plan_version_id\)/i);
});
test("a proposta força RLS e só permite escrita de preferências pessoais",()=>{
  assert.match(sql,/enable row level security/i);
  assert.match(sql,/force row level security/i);
  assert.match(sql,/revoke all on public\.%I from public, anon, authenticated, service_role/i);
  assert.match(sql,/with check \(user_id=auth\.uid\(\) and ja_private\.active_user\(\)\)/i);
  assert.doesNotMatch(sql,/grant (?:insert|update|delete)\s+on public\.ja_training_(?:plans|plan_versions|plan_exercises|sessions|executions|sets)/i);
  assert.doesNotMatch(sql,/create policy ja_training_(?:plans|versions|plan_exercises|sessions|executions|sets)_[^\n]+ for insert to authenticated/i);
});
test("leitura do profissional exige vínculo e status ativo, titular mantém histórico",()=>{
  assert.match(sql,/c\.student_user_id = auth\.uid\(\)/i);
  assert.match(sql,/c\.professional_user_id = auth\.uid\(\)/i);
  assert.match(sql,/c\.status = 'active'/i);
  assert.match(sql,/m\.status = 'active'/i);
  assert.match(sql,/o\.status = 'active'/i);
});
test("proposta não contém execução remota, segredos nem aplicação automática",()=>{
  assert.doesNotMatch(sql,/supabase db push|psql\s+-h|service_role\s*=|sb_secret_/i);
  assert.match(sql,/Sem GRANT INSERT\/UPDATE\/DELETE nas tabelas de treino/i);
});
