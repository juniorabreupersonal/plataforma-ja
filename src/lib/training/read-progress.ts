import "server-only";
import type { panelSession } from "@/lib/panels/server";
import { buildExerciseHistory } from "@/lib/training/progress-history.mjs";

type Client=NonNullable<Awaited<ReturnType<typeof panelSession>>>["client"];
export type TrainingHistoryRow = {
  id:string;sessionId:string;exerciseId:string;exerciseKey:string;variantKey:string;
  planId:string;planTitle:string;version:number;phase:string;performedAt:string|null;status:string;
  workingSets:number;workingRepetitions:number|null;maxLoadKg:number|null;volumeLoadKgReps:number|null;
  targetSets:number|null;targetRepetitions:number|null;targetLoadKg:number|null;
  sessionPse:number|null;sessionPseScale:string|null;comparisonKey:string;
};

export async function loadAuthorizedTrainingProgress(client:Client):Promise<{rows:TrainingHistoryRow[];error:string|null}> {
  // Every request uses the current authenticated user's Supabase client and RLS.
  // Fail closed on errors or a reached row cap; silently truncated charts are misleading.
  const [plans,versions,exercises,sessions,executions,sets]=await Promise.all([
    client.from("ja_training_plans").select("id,title").limit(100),
    client.from("ja_training_plan_versions").select("id,plan_id,version_number,phase_label").limit(200),
    client.from("ja_training_plan_exercises").select("id,plan_version_id,exercise_key,variant_key,target_sets,target_repetitions,target_load_kg").limit(400),
    client.from("ja_training_sessions").select("id,plan_id,plan_version_id,performed_at,planned_for,status,session_pse,session_pse_scale").limit(300),
    client.from("ja_training_executions").select("id,session_id,plan_version_id,plan_exercise_id").limit(600),
    client.from("ja_training_sets").select("execution_id,ordinal,kind,repetitions,load_kg").limit(1500)
  ]);
  const queryResults=[plans,versions,exercises,sessions,executions,sets];
  const limits=[100,200,400,300,600,1500];
  if(queryResults.some((r,i)=>r.error||!Array.isArray(r.data)||r.data.length>=limits[i])){
    return {rows:[],error:"Não foi possível carregar um histórico completo e autorizado. Tente novamente ou solicite paginação."};
  }
  try {
    const raw=buildExerciseHistory({
      plans:plans.data??[],versions:versions.data??[],exercises:exercises.data??[],
      sessions:sessions.data??[],executions:executions.data??[],sets:sets.data??[]
    });
    return {rows:raw as TrainingHistoryRow[],error:null};
  } catch {
    return {rows:[],error:"Não foi possível montar o histórico de evolução."};
  }
}
