// Pure aggregations. Do not infer hypertrophy, strength, or quality from changes.
import { compareValue } from "./comparison.mjs";
const valid = x => typeof x === "number" && Number.isFinite(x);
const safe = v => v===null||v===undefined ? null : (typeof v==="number" ? (valid(v)?v:null) : typeof v==="string"&&v.trim()!==""&&valid(Number(v))?Number(v):null);
/** @param {{ plans: Array<any>, versions: Array<any>, exercises: Array<any>, sessions: Array<any>, executions: Array<any>, sets: Array<any> }} input */
export function buildExerciseHistory({plans=[],versions=[],exercises=[],sessions=[],executions=[],sets=[]}) {
 const plansById=new Map(plans.map(x=>[x.id,x]));
 const versionsById=new Map(versions.map(x=>[x.id,x]));
 const exerciseById=new Map(exercises.map(x=>[x.id,x]));
 const sessionById=new Map(sessions.map(x=>[x.id,x]));
 const setsByExecution=new Map();
 for(const set of sets) {
   if(!setsByExecution.has(set.execution_id))setsByExecution.set(set.execution_id,[]);
   setsByExecution.get(set.execution_id).push(set);
 }
 const result=[];
 for(const execution of executions) {
   const session=sessionById.get(execution.session_id);
   if(!session||!plansById.has(session.plan_id))continue;
   const exercise=exerciseById.get(execution.plan_exercise_id);
   const version=versionsById.get(session.plan_version_id);
   if(!exercise||!version||exercise.plan_version_id!==version.id||version.plan_id!==session.plan_id||execution.plan_version_id!==session.plan_version_id)continue;
   const working=(setsByExecution.get(execution.id)||[]).filter(s=>s.kind==="working");
   const loads=working.map(s=>safe(s.load_kg)), reps=working.map(s=>safe(s.repetitions));
   const complete=working.length>0&&loads.every(valid)&&reps.every(valid);
   const volumeLoad=complete?Number(working.reduce((sum,s,i)=>sum+loads[i]*reps[i],0).toFixed(3)):null;
   const totalReps=working.length>0&&reps.every(valid)?reps.reduce((a,b)=>a+b,0):null;
   const maxLoad=working.length>0&&loads.every(valid)?Math.max(...loads):null;
   const targetSets=safe(exercise.target_sets);
   const prescribedReps=safe(exercise.target_repetitions);
   result.push({
     id:execution.id,sessionId:session.id,exerciseId:exercise.id,
     exerciseKey:exercise.exercise_key,variantKey:exercise.variant_key,
     planId:session.plan_id,planTitle:plansById.get(session.plan_id).title,
     version:version.version_number,phase:version.phase_label,
     performedAt:session.performed_at??session.planned_for??null,
     status:session.status,
     workingSets:working.length,workingRepetitions:totalReps,
     maxLoadKg:maxLoad,volumeLoadKgReps:volumeLoad,
     targetSets,targetRepetitions:prescribedReps,targetLoadKg:safe(exercise.target_load_kg),
     sessionPse:safe(session.session_pse),sessionPseScale:session.session_pse_scale??null,
     // Only same prescribed exercise & variant should be compared historically.
     comparisonKey:JSON.stringify([session.plan_id,exercise.exercise_key,exercise.variant_key])
   });
 }
 return result.sort((a,b)=>String(a.performedAt||"").localeCompare(String(b.performedAt||""))||a.id.localeCompare(b.id));
}
/** @param {Array<any>} history @param {string} comparisonKey @param {string} metric */
export function progressSeries(history,comparisonKey,metric) {
 const allowed=new Set(["workingSets","workingRepetitions","maxLoadKg","volumeLoadKgReps","sessionPse"]);
 if(!allowed.has(metric))return [];
 const selected=history.filter(x=>x.comparisonKey===comparisonKey&&x.status==="completed");
 let first=null;
 return selected.map(x=>{
   const value=safe(x[metric]);
   if(first===null&&value!==null)first=value;
   const delta=first===null?{absolute:null,percentage:null,status:"missing"}:compareValue(first,value);
   return {...x,value,absoluteDelta:delta.absolute,percentageDelta:delta.percentage,change:delta.status};
 });
}
