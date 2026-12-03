import test from "node:test";
import assert from "node:assert/strict";
import {validateCompletedSession,summarizeExerciseExecution,createPrescriptionRevision,comparePrescribedToExecuted} from "../../src/lib/training/session-model.mjs";

const working=(ordinal,repetitions,loadKg)=>({ordinal,kind:"working",repetitions,loadKg,restSeconds:90,rir:2,rpe:8});
const warmup=(ordinal)=>({...working(ordinal,12,10),kind:"warmup"});
const executed={exerciseId:"supino",variant:"barra",status:"completed",prescriptionId:"p1",prescriptionVersion:1,sessionPse:7,sessionPseScale:"CR10",sets:[warmup(1),working(2,10,20),working(3,10,25)]};
const rev=Object.freeze({...createPrescriptionRevision({prescriptionId:"p1",previousVersion:0,authorId:"prof1",createdAt:"2026-12-02T12:00:00Z",exerciseId:"supino",variant:"barra",phase:"volume",targetSets:2,targetRepetitions:10,targetLoadKg:20,targetRestSeconds:90}),status:"approved"});

test("calcula somente séries de trabalho e preserva a PSE da sessão",()=>{
  assert.deepEqual(summarizeExerciseExecution(executed),{ok:true,status:"completed",workingSets:2,totalRepetitions:20,volumeLoadKgReps:450,volumeLoadUnit:"kg·reps",excludedWarmupSets:1,sessionPse:7,sessionPseScale:"CR10"});
});
test("carga ausente não vira zero e impede soma parcial enganosa",()=>{
  const data={...executed,sets:[working(1,10,null),working(2,10,25)]};
  assert.equal(summarizeExerciseExecution(data).volumeLoadKgReps,null);
});
test("registro com carga zero explícita mantém volume zero",()=>{
  const data={...executed,sets:[working(1,10,0)]};
  assert.equal(summarizeExerciseExecution(data).volumeLoadKgReps,0);
});
test("nega ordinal duplicado, repetições inválidas e PSE sem escala",()=>{
  assert.equal(validateCompletedSession({...executed,sets:[working(1,10,20),working(1,10,25)]}).reason,"duplicate_ordinal");
  assert.equal(validateCompletedSession({...executed,sets:[working(1,-1,25)]}).reason,"invalid_repetitions");
  assert.equal(validateCompletedSession({...executed,sessionPseScale:null}).reason,"invalid_session_pse");
  assert.equal(validateCompletedSession({...executed,status:"skipped"}).reason,"skipped_has_sets");
});
test("comparação exige versão aprovada exata da prescrição",()=>{
  assert.equal(comparePrescribedToExecuted(rev,executed).comparable,true);
  assert.equal(comparePrescribedToExecuted({...rev,status:"draft"},executed).comparable,false);
  assert.equal(comparePrescribedToExecuted({...rev,version:2},executed).reason,"prescription_version_not_approved_or_mismatched");
  assert.equal(comparePrescribedToExecuted({...rev,variant:"smith"},executed).reason,"exercise_or_variant_mismatch");
});
test("revisões incrementam versões e não mutam a prescrição anterior",()=>{
  assert.equal(rev.version,1);
  const next=createPrescriptionRevision({prescriptionId:"p1",previousVersion:rev.version,authorId:"prof1",createdAt:"2026-12-03T12:00:00Z",exerciseId:"supino",variant:"barra",phase:"intensidade",targetSets:3,targetRepetitions:8,targetLoadKg:25,targetRestSeconds:120});
  assert.equal(next.version,2);
  assert.equal(next.status,"draft");
  assert.equal(rev.targetSets,2);
  assert.equal(Object.isFrozen(next),true);
});
