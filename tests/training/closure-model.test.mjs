import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareTrainingClosure,isFinalTrainingStatus,isResumableTrainingStatus} from '../../src/lib/training/closure-model.mjs';
const a='11111111-1111-4111-8111-111111111111';
const b='22222222-2222-4222-8222-222222222222';
const c='33333333-3333-4333-8333-333333333333';
const d='44444444-4444-4444-8444-444444444444';
const draft={draftId:a,planId:b,planVersionId:c,revision:3,status:'draft'};
const completion={planId:b,planVersionId:c,requestId:d,sessionPse:6,executions:[{exerciseId:a,sets:[{kind:'working',repetitions:8,loadKg:40,restSeconds:90,rir:2,rpe:8}]}]};
test('intentional early close is a final partial session, not a resumable draft',()=>{
  const result=prepareTrainingClosure({draft,completion,intent:'ended_early',expectedRevision:3});
  assert.equal(result.ok,true,JSON.stringify(result));
  assert.equal(result.value.status,'partial');
  assert.equal(isFinalTrainingStatus(result.value.status),true);
  assert.equal(isResumableTrainingStatus(result.value.status),false);
});
test('explicit normal finish is completed, regardless of inferred counts',()=>{
  const result=prepareTrainingClosure({draft,completion,intent:'finished',expectedRevision:3});
  assert.equal(result.value.status,'completed');
});
test('draft is resumable but does not count as final',()=>{
  assert.equal(isResumableTrainingStatus('draft'),true);
  assert.equal(isFinalTrainingStatus('draft'),false);
});
test('revision mismatch prevents closure',()=>{
  assert.equal(prepareTrainingClosure({draft,completion,intent:'ended_early',expectedRevision:2}).reason,'revision_conflict');
});
test('prescription version cannot change silently',()=>{
  assert.equal(prepareTrainingClosure({draft,completion:{...completion,planVersionId:d},intent:'finished',expectedRevision:3}).reason,'prescription_version_mismatch');
});
test('finishing requires a real work set, including an early ending',()=>{
  const input={...completion,executions:[{exerciseId:a,sets:[{...completion.executions[0].sets[0],kind:'warmup'}]}]};
  assert.equal(prepareTrainingClosure({draft,completion:input,intent:'ended_early',expectedRevision:3}).reason,'invalid_final_execution');
});
test('a closed session cannot be finalized twice',()=>{
  assert.equal(prepareTrainingClosure({draft:{...draft,status:'partial'},completion,intent:'finished',expectedRevision:3}).reason,'draft_not_open');
});
test('optional early-ending note is length constrained',()=>{
  const x=prepareTrainingClosure({draft,completion:{...completion,reason:'Tempo insuficiente'},intent:'ended_early',expectedRevision:3});
  assert.equal(x.value.reason,'Tempo insuficiente');
  assert.equal(prepareTrainingClosure({draft,completion:{...completion,reason:'x'.repeat(501)},intent:'ended_early',expectedRevision:3}).reason,'invalid_reason');
});

test('idempotent submission requires a valid request UUID',()=>{
  assert.equal(prepareTrainingClosure({draft,completion:{...completion,requestId:'bad'},intent:'finished',expectedRevision:3}).reason,'invalid_submission_identity');
});
