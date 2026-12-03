import test from "node:test";
import assert from "node:assert/strict";
import {buildExerciseHistory,progressSeries} from "../../src/lib/training/progress-history.mjs";

const base={plans:[{id:"plan1",title:"Plano A"}],versions:[{id:"v1",plan_id:"plan1",version_number:1,phase_label:"Volume"},{id:"v2",plan_id:"plan1",version_number:2,phase_label:"Recuperação programada"}],
 exercises:[{id:"e1",plan_version_id:"v1",exercise_key:"supino",variant_key:"barra",target_sets:2,target_repetitions:10,target_load_kg:20},
 {id:"e2",plan_version_id:"v2",exercise_key:"supino",variant_key:"barra",target_sets:1,target_repetitions:8,target_load_kg:15},
 {id:"other",plan_version_id:"v1",exercise_key:"supino",variant_key:"halter",target_sets:3,target_repetitions:8,target_load_kg:15}],
 sessions:[{id:"s1",plan_id:"plan1",plan_version_id:"v1",performed_at:"2026-12-01T10:00:00Z",status:"completed",session_pse:7,session_pse_scale:"CR10"},
 {id:"s2",plan_id:"plan1",plan_version_id:"v2",performed_at:"2026-12-03T10:00:00Z",status:"completed",session_pse:6,session_pse_scale:"CR10"}],
 executions:[{id:"x1",session_id:"s1",plan_version_id:"v1",plan_exercise_id:"e1"},
 {id:"x2",session_id:"s2",plan_version_id:"v2",plan_exercise_id:"e2"}],
 sets:[{execution_id:"x1",kind:"warmup",repetitions:10,load_kg:10},
 {execution_id:"x1",kind:"working",repetitions:10,load_kg:20},
 {execution_id:"x1",kind:"working",repetitions:10,load_kg:25},
 {execution_id:"x2",kind:"working",repetitions:8,load_kg:15}]
};
test("preserva versão e fase original em cada execução",()=>{
 const history=buildExerciseHistory(base);
 assert.equal(history.length,2);
 assert.deepEqual(history.map(x=>x.version),[1,2]);
 assert.equal(history[1].phase,"Recuperação programada");
 assert.equal(history[0].volumeLoadKgReps,450);
 assert.equal(history[1].volumeLoadKgReps,120);
 assert.equal(history[0].workingSets,2);
 assert.equal(history[0].workingRepetitions,20);
});
test("variação numérica negativa não é classificada automaticamente como regressão",()=>{
 const h=buildExerciseHistory(base);
 const p=progressSeries(h,h[0].comparisonKey,"maxLoadKg");
 assert.deepEqual(p.map(x=>x.value),[25,15]);
 assert.equal(p[1].percentageDelta,-40);
 assert.equal(p[1].phase,"Recuperação programada");
});
test("cargas desconhecidas não são convertidas em zero e ocultam métrica incompleta",()=>{
 const data={...base,sets:base.sets.map(s=>s.execution_id==="x1"&&s.load_kg===25?{...s,load_kg:null}:s)};
 const h=buildExerciseHistory(data);
 assert.equal(h[0].maxLoadKg,null);
 assert.equal(h[0].volumeLoadKgReps,null);
 const p=progressSeries(h,h[0].comparisonKey,"maxLoadKg");
 assert.equal(p[0].value,null);
 assert.equal(p[1].percentageDelta,0);
});
test("não mistura variações, sessões sem prescrição correspondente ou séries de aquecimento",()=>{
 const extended={...base,executions:[...base.executions,{id:"x3",session_id:"s1",plan_version_id:"v1",plan_exercise_id:"other"},
 {id:"x4",session_id:"s2",plan_version_id:"v1",plan_exercise_id:"e1"}],
 sets:[...base.sets,{execution_id:"x3",kind:"working",repetitions:8,load_kg:15}]};
 const h=buildExerciseHistory(extended);
 assert.equal(h.length,3);
 assert.notEqual(h.find(x=>x.id==="x3").comparisonKey,h.find(x=>x.id==="x1").comparisonKey);
 assert.equal(h.find(x=>x.id==="x1").volumeLoadKgReps,450);
});
test("ausência de registro e denominador zero tornam percentual indisponível",()=>{
 const data={...base,sets:base.sets.map(s=>({...s,load_kg:0}))};
 const h=buildExerciseHistory(data),p=progressSeries(h,h[0].comparisonKey,"maxLoadKg");
 assert.equal(p[1].percentageDelta,null);
 assert.equal(progressSeries(h,h[0].comparisonKey,"invalid").length,0);
});
