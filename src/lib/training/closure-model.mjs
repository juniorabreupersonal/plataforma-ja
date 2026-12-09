// Pure state transition contract for the JA training diary.
// This module does NOT persist or authorize a session. SQL/RPC must recheck.
import { validateTrainingPayload } from './session-payload.mjs';

const fail = (reason) => ({ ok: false, reason });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const intents = new Set(['finished', 'ended_early']);
const states = new Set(['draft', 'completed', 'partial', 'discarded']);

/**
 * 'partial' is an intentionally closed session with part of the prescription
 * performed. A 'draft' is still resumable and MUST NOT enter session metrics.
 * Completion status is based on an explicit close action, not inferred solely
 * from executed exercise count or work-volume.
 */
export function prepareTrainingClosure({ draft, completion, intent, expectedRevision }) {
  if (!draft || draft.status !== 'draft') return fail('draft_not_open');
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0 ||
      draft.revision !== expectedRevision) return fail('revision_conflict');
  if (!intents.has(intent)) return fail('invalid_close_intent');
  if (!completion || typeof completion !== 'object' || Array.isArray(completion)) return fail('invalid_completion');
  if (!UUID.test(draft.draftId || '') || !UUID.test(completion.requestId || '')) return fail('invalid_submission_identity');
  if (completion.planId !== draft.planId ||
      completion.planVersionId !== draft.planVersionId) return fail('prescription_version_mismatch');
  // For a draft, exercise sets may still be incomplete. At closure, the
  // existing completed-session validator applies to ALL actually performed sets.
  const validated = validateTrainingPayload({
    planId: completion.planId,
    executions: completion.executions,
    sessionPse: completion.sessionPse,
  });
  if (!validated.ok) return fail('invalid_final_execution');
  // Reason can be recorded as user-supplied text only for an early ending.
  const note = completion.reason ?? null;
  if (note !== null && (typeof note !== 'string' || note.length > 500)) return fail('invalid_reason');
  if (intent === 'finished' && note !== null) return fail('reason_only_for_early_end');
  return {
    ok: true,
    value: {
      draftId: draft.draftId,
      expectedRevision,
      planId: validated.value.planId,
      planVersionId: draft.planVersionId,
      requestId: completion.requestId,
      executions: validated.value.executions,
      sessionPse: validated.value.sessionPse,
      status: intent === 'ended_early' ? 'partial' : 'completed',
      reason: note,
    },
  };
}

export function isFinalTrainingStatus(status) {
  return states.has(status) && (status === 'completed' || status === 'partial');
}

export function isResumableTrainingStatus(status) {
  return status === 'draft';
}
