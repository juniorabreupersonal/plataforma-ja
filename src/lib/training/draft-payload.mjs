// Domain-only validation for partial training session drafts.
// No persistence, authorization or network I/O. RPC must revalidate all writes.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const kinds = new Set(['working','warmup','approach']);
const bounded = (n,min,max,integer=false) => typeof n === 'number' && Number.isFinite(n) && n>=min && n<=max && (!integer || Number.isInteger(n));
const optional = (n,min,max,integer=false) => n===null || bounded(n,min,max,integer);
const plain = x => x!==null && typeof x==='object' && !Array.isArray(x);
const error = reason => ({ok:false,reason});

/** A partial draft may have zero exercises and incomplete series; it is never a completed session. */
export function validateTrainingDraft(raw) {
  if (!plain(raw) || !UUID.test(raw.draftId||'') || !UUID.test(raw.planId||'') || !UUID.test(raw.planVersionId||'')) return error('invalid_identity');
  if (!Number.isSafeInteger(raw.revision) || raw.revision<0) return error('invalid_revision');
  if (!Array.isArray(raw.executions) || raw.executions.length>30) return error('invalid_executions');
  if (raw.sessionPse !== undefined && raw.sessionPse !== null) return error('session_pse_only_on_completion');
  let count=0;
  const ids=new Set();
  const executions=[];
  for (const ex of raw.executions) {
    if (!plain(ex) || !UUID.test(ex.exerciseId||'') || ids.has(ex.exerciseId)) return error('invalid_or_duplicate_exercise');
    ids.add(ex.exerciseId);
    if (!Array.isArray(ex.sets) || ex.sets.length>30) return error('invalid_sets');
    const sets=[];
    for (const set of ex.sets) {
      if (!plain(set) || !kinds.has(set.kind)) return error('invalid_set_kind');
      // Incomplete form controls are normalized to null before this validator.
      if (!optional(set.repetitions,0,1000,true) || !optional(set.loadKg,0,99999) || !optional(set.restSeconds,0,3600,true) || !optional(set.rir,0,20,true) || !optional(set.rpe,0,10)) return error('invalid_set_values');
      sets.push({kind:set.kind,repetitions:set.repetitions,loadKg:set.loadKg,restSeconds:set.restSeconds,rir:set.rir,rpe:set.rpe});
      count++;
      if (count>150) return error('too_many_sets');
    }
    executions.push({exerciseId:ex.exerciseId,sets});
  }
  return {ok:true,value:{draftId:raw.draftId,planId:raw.planId,planVersionId:raw.planVersionId,revision:raw.revision,executions}};
}

/** Optimistic-lock check: callers must perform equivalent conditional update in SQL. */
export function checkDraftRevision(expected,current,status) {
  if (!Number.isSafeInteger(expected)||expected<0 || !Number.isSafeInteger(current)||current<0) return error('invalid_revision');
  if (status!=='draft') return error('draft_not_editable');
  if (expected!==current) return error('revision_conflict');
  return {ok:true,nextRevision:current+1};
}