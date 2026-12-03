// Contrato de domínio puro (v1) para treinos — sem I/O, Auth, SQL ou dados reais.
// Somente valores finitos e séries realizadas podem alimentar métricas de execução.
// A prescrição é imutável: revisões criam novas versões.
const isNumber = (value) => typeof value === "number" && Number.isFinite(value);
const nonnegative = (value) => isNumber(value) && value >= 0;
const positiveInteger = (value) => Number.isInteger(value) && value > 0;
const allowedSetKinds = new Set(["working", "warmup", "approach"]);
const allowedSessionStates = new Set(["planned", "completed", "partial", "skipped"]);

export function validateTrainingSet(set) {
  if (!set || typeof set !== "object" || !positiveInteger(set.ordinal)) return { ok: false, reason: "invalid_ordinal" };
  if (!allowedSetKinds.has(set.kind)) return { ok: false, reason: "invalid_kind" };
  if (!Number.isInteger(set.repetitions) || set.repetitions < 0) return { ok: false, reason: "invalid_repetitions" };
  if (set.loadKg !== null && !nonnegative(set.loadKg)) return { ok: false, reason: "invalid_load" };
  if (set.restSeconds !== null && !nonnegative(set.restSeconds)) return { ok: false, reason: "invalid_rest" };
  if (set.rir !== null && (!Number.isInteger(set.rir) || set.rir < 0 || set.rir > 20)) return { ok: false, reason: "invalid_rir" };
  if (set.rpe !== null && (!isNumber(set.rpe) || set.rpe < 0 || set.rpe > 10)) return { ok: false, reason: "invalid_rpe" };
  return { ok: true, reason: null };
}

export function validateCompletedSession(session) {
  if (!session || typeof session !== "object" || !allowedSessionStates.has(session.status)) return { ok:false, reason:"invalid_status" };
  if (typeof session.exerciseId !== "string" || !session.exerciseId.trim()) return { ok:false, reason:"invalid_exercise" };
  if (typeof session.variant !== "string" || !session.variant.trim()) return { ok:false, reason:"invalid_variant" };
  if (!Array.isArray(session.sets)) return { ok:false, reason:"missing_sets" };
  if (session.status === "skipped" && session.sets.length !== 0) return { ok:false, reason:"skipped_has_sets" };
  if (session.status === "completed" && session.sets.length === 0) return { ok:false, reason:"completed_without_sets" };
  const ordinals = new Set();
  for (const set of session.sets) {
    const v = validateTrainingSet(set);
    if (!v.ok) return v;
    if (ordinals.has(set.ordinal)) return { ok:false, reason:"duplicate_ordinal" };
    ordinals.add(set.ordinal);
  }
  if (session.sessionPse !== null && (session.sessionPseScale !== "CR10" || !isNumber(session.sessionPse) || session.sessionPse < 0 || session.sessionPse > 10)) return { ok:false, reason:"invalid_session_pse" };
  if (session.sessionPse === null && session.sessionPseScale !== null) return { ok:false, reason:"scale_without_pse" };
  return { ok:true, reason:null };
}

export function summarizeExerciseExecution(session) {
  const check=validateCompletedSession(session);
  if (!check.ok) return { ok:false, reason:check.reason };
  const working=session.sets.filter(s=>s.kind==="working");
  const totalRepetitions=working.reduce((n,s)=>n+s.repetitions,0);
  const loadEligible=working.filter(s=>s.loadKg !== null);
  const volumeLoadKnownKgReps=loadEligible.reduce((n,s)=>n+s.repetitions*s.loadKg,0);
  return {
    ok:true, status:session.status, workingSets:working.length, totalRepetitions,
    // null quando nem todas as cargas das séries de trabalho estão disponíveis;
    // zero somente quando todas foram medidas e a soma realmente é zero.
    volumeLoadKgReps:working.length>0 && loadEligible.length===working.length ? Number(volumeLoadKnownKgReps.toFixed(4)) : null,
    volumeLoadUnit:"kg·reps", excludedWarmupSets:session.sets.length-working.length,
    sessionPse:session.sessionPse, sessionPseScale:session.sessionPseScale
  };
}

export function createPrescriptionRevision({prescriptionId,previousVersion,authorId,createdAt,exerciseId,variant,phase,targetSets,targetRepetitions,targetLoadKg,targetRestSeconds}) {
  if (!prescriptionId || !authorId || !createdAt || !exerciseId || !variant || !phase ||
      !Number.isInteger(previousVersion) || previousVersion < 0 || !positiveInteger(targetSets) ||
      !positiveInteger(targetRepetitions) || (targetLoadKg !== null && !nonnegative(targetLoadKg)) ||
      (targetRestSeconds !== null && !nonnegative(targetRestSeconds))) throw new Error("Invalid prescription revision");
  return Object.freeze({
    prescriptionId, version:previousVersion+1, authorId, createdAt, exerciseId, variant, phase,
    targetSets,targetRepetitions,targetLoadKg,targetRestSeconds, status:"draft"
  });
}

export function comparePrescribedToExecuted(revision,session) {
  if (!revision || !session || revision.exerciseId!==session.exerciseId || revision.variant!==session.variant) {
    return { comparable:false, reason:"exercise_or_variant_mismatch" };
  }
  if (revision.status !== "approved" || session.prescriptionVersion !== revision.version || session.prescriptionId !== revision.prescriptionId) {
    return { comparable:false, reason:"prescription_version_not_approved_or_mismatched" };
  }
  const summary=summarizeExerciseExecution(session);
  if (!summary.ok) return { comparable:false, reason:summary.reason };
  return {
    comparable:true, prescriptionVersion:revision.version, phase:revision.phase,
    performedSets:summary.workingSets, prescribedSets:revision.targetSets,
    setsDifference:summary.workingSets-revision.targetSets,
    plannedRepetitionsPerSet:revision.targetRepetitions,
    // Sessões executadas podem ter repetições diferentes em cada série.
    performedRepetitionsPerSet:session.sets.filter(s=>s.kind==="working").map(s=>s.repetitions),
    targetLoadKg:revision.targetLoadKg,
    performedLoadKgBySet:session.sets.filter(s=>s.kind==="working").map(s=>s.loadKg),
    volumeLoadKgReps:summary.volumeLoadKgReps,
    // Não classificar cumprimento como qualidade/resultado muscular.
    classification:"numerical_comparison_only"
  };
}
