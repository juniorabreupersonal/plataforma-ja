import test from "node:test";
import assert from "node:assert/strict";
import { compareValue, compareSessions, describeChange } from "../../src/lib/training/comparison.mjs";

test("20 kg para 25 kg indica +5 kg e +25%, sem inferir força", () => {
  assert.deepEqual(compareValue(20,25),{absolute:5,percentage:25,status:"increase"});
});
test("redução intencional continua sendo variação numérica", () => {
  const a={exerciseId:"squat",variant:"free",unit:"kg",load:25};
  const b={...a,load:20};
  const r=compareSessions(a,b,"load");
  assert.deepEqual(r.comparison,{absolute:-5,percentage:-20,status:"decrease"});
  assert.match(describeChange(r,"recovery"),/não classificar como regressão/);
});
test("ausente é diferente de zero",()=>{
  assert.equal(compareValue(null,20).status,"missing");
  assert.equal(compareValue(undefined,20).status,"missing");
  assert.equal(compareValue(0,20).percentage,null);
  assert.equal(compareValue(0,0).status,"stable");
});
test("impede comparação de variantes, escalas e períodos de coleta diferentes",()=>{
  const a={exerciseId:"row",variant:"cable",unit:"kg",scale:"0-10",collectionPoint:"session",rpe:7};
  assert.equal(compareSessions(a,{...a,variant:"machine"},"rpe").comparable,false);
  assert.equal(compareSessions(a,{...a,scale:"6-20"},"rpe").comparable,false);
  assert.equal(compareSessions(a,{...a,collectionPoint:"set"},"rpe").comparable,false);
  assert.equal(compareSessions(a,{...a,rpe:8},"rpe").comparable,true);
});
test("não calcula percentual usando valor inicial nulo ou inválido",()=>{
  assert.equal(compareValue(NaN,20).percentage,null);
  assert.equal(compareValue(0,15).percentage,null);
  assert.equal(compareValue(20,20).percentage,0);
});
