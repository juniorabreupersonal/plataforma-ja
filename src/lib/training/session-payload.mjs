// Pure input validator for one completed training session.
// No network, no roles, no access to the database. SQL RPC enforces authorization.
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const finite=(n)=>typeof n==="number"&&Number.isFinite(n);
const bounded=(v,min,max,integer=false)=>finite(v)&&v>=min&&v<=max&&(!integer||Number.isInteger(v));
const optional=(v,min,max,integer=false)=>v===null||bounded(v,min,max,integer);
const allowedKinds=new Set(["working","warmup","approach"]);
export function validateTrainingPayload(raw) {
  if (!raw || typeof raw!=="object" || Array.isArray(raw) || !uuid.test(raw.planId||"")) return {ok:false,error:"Plano inválido."};
  if (!Array.isArray(raw.executions)||raw.executions.length<1||raw.executions.length>30) return {ok:false,error:"Selecione entre 1 e 30 exercícios."};
  if (!optional(raw.sessionPse,0,10)) return {ok:false,error:"PSE da sessão inválida."};
  const ids=new Set();
  let count=0;
  let hasWorking=false;
  const executions=[];
  for(const ex of raw.executions){
    if(!ex||typeof ex!=="object"||Array.isArray(ex)||!uuid.test(ex.exerciseId||"")||ids.has(ex.exerciseId)) return {ok:false,error:"Exercício inválido ou repetido."};
    ids.add(ex.exerciseId);
    if(!Array.isArray(ex.sets)||ex.sets.length<1||ex.sets.length>30) return {ok:false,error:"Cada exercício precisa de 1 a 30 séries."};
    const sets=[];
    for(const set of ex.sets){
      if(!set||typeof set!=="object"||Array.isArray(set)||!allowedKinds.has(set.kind)) return {ok:false,error:"Tipo de série inválido."};
      if(!bounded(set.repetitions,0,1000,true)||!optional(set.loadKg,0,99999)||!optional(set.restSeconds,0,3600,true)||!optional(set.rir,0,20,true)||!optional(set.rpe,0,10)) return {ok:false,error:"Revise repetições, carga, descanso, RIR ou RPE."};
      if(set.kind==="working")hasWorking=true;
      sets.push({kind:set.kind,repetitions:set.repetitions,loadKg:set.loadKg,restSeconds:set.restSeconds,rir:set.rir,rpe:set.rpe});
      count++;
    }
    executions.push({exerciseId:ex.exerciseId,sets});
  }
  if(!hasWorking)return {ok:false,error:"Registre pelo menos uma série de trabalho para concluir o treino."};
  if(count>150)return {ok:false,error:"Número máximo de 150 séries por sessão excedido."};
  return {ok:true,value:{planId:raw.planId,sessionPse:raw.sessionPse,executions}};
}
