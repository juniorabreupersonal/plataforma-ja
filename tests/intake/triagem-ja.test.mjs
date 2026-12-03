import test from "node:test";
import assert from "node:assert/strict";
import {questions,evaluateIntake} from "../../src/lib/intake/triagem-ja.mjs";
const normal={goal:"hipertrofia",experience:"retornando",availableDays:3,sessionMinutes:60,equipment:"academia",painOrLimitation:"nao",medicalFollowup:"nao",recentSymptoms:"nao"};
test("continua apenas à avaliação profissional, nunca libera para treinar",()=>{
 const result=evaluateIntake(normal);
 assert.equal(result.ok,true);assert.equal(result.route,"continue_to_professional_assessment");
 assert.match(result.note,/Nenhum estado/);
});
test("sinaliza para análise profissional qualquer resposta com risco incerto ou positivo",()=>{
 for(const key of ["painOrLimitation","medicalFollowup","recentSymptoms"]){
  const next={...normal,[key]:"sim"};
  assert.equal(evaluateIntake(next).route,"professional_review");
 }
 assert.equal(evaluateIntake({...normal,medicalFollowup:"nao_sei"}).route,"professional_review");
 assert.equal(evaluateIntake({...normal,painOrLimitation:"prefiro_discutir_com_profissional"}).route,"professional_review");
});
test("falha fechado em perguntas incompletas e respostas adulteradas",()=>{
 assert.equal(evaluateIntake({...normal,goal:"liberado"}).ok,false);
 assert.equal(evaluateIntake({...normal,availableDays:0}).ok,false);
 assert.equal(evaluateIntake({...normal,sessionMinutes:"60"}).ok,false);
 assert.equal(evaluateIntake({...normal,recentSymptoms:undefined}).ok,false);
 assert.equal(evaluateIntake(null).ok,false);
 assert.equal(evaluateIntake({...normal,additionalContext:"x".repeat(501)}).ok,false);
});
test("formulário tem IDs únicos, opções válidas e campos sensíveis marcados",()=>{
 assert.equal(new Set(questions.map(q=>q.id)).size,questions.length);
 assert.equal(questions.filter(q=>q.sensitive).length,4);
});
