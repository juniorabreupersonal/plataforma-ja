import test from "node:test";
import assert from "node:assert/strict";
import {buildCareJourney,buildJourneys} from "../../src/lib/journey/status.mjs";
const care={id:"care1",status:"active",student_user_id:"student1"};
test("jornada sem triagem nem plano não simula liberação",()=>{
 const r=buildCareJourney({care});
 assert.equal(r.relationship.key,"active");assert.equal(r.triage.key,"not_started");
 assert.equal(r.prescription.key,"none");assert.equal(r.training.completedCount,0);
 assert.equal(r.professionalClearance,"not_determined_by_journey");
});
test("triagem revisada não constitui aptidão automática",()=>{
 const r=buildCareJourney({care,intake:{status:"reviewed"}});
 assert.equal(r.triage.key,"reviewed");assert.equal(r.hasReviewedIntake,true);
 assert.equal(r.professionalClearance,"not_determined_by_journey");
});
test("conta somente sessões concluídas do plano vinculado",()=>{
 const r=buildCareJourney({care,plans:[
 {id:"p1",care_relationship_id:"care1",status:"active"},
 {id:"p2",care_relationship_id:"care2",status:"active"}
 ],sessions:[
 {id:"s1",plan_id:"p1",status:"completed"},{id:"s2",plan_id:"p1",status:"partial"},
 {id:"s3",plan_id:"p2",status:"completed"}]});
 assert.equal(r.prescription.key,"active");assert.equal(r.training.completedCount,1);
});
test("jornadas isolam vínculos e triagens distintas",()=>{
 const res=buildJourneys({care:[care,{id:"care2",status:"active",student_user_id:"student2"}],
 intakes:[{care_relationship_id:"care1",status:"additional_information_needed"}],
 plans:[{id:"p2",care_relationship_id:"care2",status:"draft"}],sessions:[]});
 assert.equal(res[0].triage.key,"additional_information_needed");
 assert.equal(res[1].triage.key,"not_started");assert.equal(res[0].prescription.key,"none");
 assert.equal(res[1].prescription.key,"pending");
});
