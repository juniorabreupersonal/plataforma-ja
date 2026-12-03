import test from "node:test";
import assert from "node:assert/strict";
import {validateTrainingPayload} from "../../src/lib/training/session-payload.mjs";
const id1="10000000-0000-4000-8000-000000000001",id2="10000000-0000-4000-8000-000000000002";
const set=(kind="working")=>({kind,repetitions:10,loadKg:25,restSeconds:90,rir:2,rpe:8});
const good={planId:id1,sessionPse:7,executions:[{exerciseId:id1,sets:[set("warmup"),set(),set()]},{exerciseId:id2,sets:[set()]}]};
test("valida sessão com vários exercícios e séries distintas",()=>{
 const r=validateTrainingPayload(good);
 assert.equal(r.ok,true);assert.equal(r.value.executions.length,2);
 assert.equal(r.value.executions[0].sets.length,3);
});
test("valores ausentes não são zeros",()=>{
 const r=validateTrainingPayload({...good,sessionPse:null,executions:[{exerciseId:id1,sets:[{...set(),loadKg:null,rir:null,rpe:null,restSeconds:null}]}]});
 assert.equal(r.ok,true);assert.equal(r.value.executions[0].sets[0].loadKg,null);
});
test("rejeita exercício repetido e série inválida",()=>{
 assert.equal(validateTrainingPayload({...good,executions:[good.executions[0],good.executions[0]]}).ok,false);
 assert.equal(validateTrainingPayload({...good,executions:[{exerciseId:id1,sets:[{...set(),repetitions:-1}]}]}).ok,false);
 assert.equal(validateTrainingPayload({...good,executions:[{exerciseId:id1,sets:[{...set(),rpe:12}]}]}).ok,false);
});
test("impede marcar treino apenas com aquecimento como concluído",()=>{
 assert.equal(validateTrainingPayload({...good,executions:[{exerciseId:id1,sets:[set("warmup")]}]}).ok,false);
});
test("não aceita payload enorme ou malformado",()=>{
 assert.equal(validateTrainingPayload(null).ok,false);
 assert.equal(validateTrainingPayload({...good,executions:[]}).ok,false);
 assert.equal(validateTrainingPayload({...good,executions:[{exerciseId:id1,sets:Array.from({length:31},()=>set())}]}).ok,false);
 assert.equal(validateTrainingPayload({...good,sessionPse:Infinity}).ok,false);
 assert.equal(validateTrainingPayload({...good,executions:[{exerciseId:id1,sets:[{...set(),loadKg:"25"}]}]}).ok,false);
});
