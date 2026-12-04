"use client";

import { useActionState, useMemo, useRef, useState } from "react";
import { recordFullTrainingSession } from "@/app/treinamento/actions";
import { validateTrainingPayload } from "@/lib/training/session-payload.mjs";

type PrescribedExercise = {
  id:string;
  label:string;
  targetSets:number;
  targetRepetitions:number;
  targetLoadKg:number|null;
};
type SetKind="working"|"warmup"|"approach";
type DraftSet={key:number;kind:SetKind;repetitions:string;loadKg:string;restSeconds:string;rir:string;rpe:string};
type DraftExercise={id:string;label:string;selected:boolean;sets:DraftSet[]};
const css="mt-1 block w-full min-w-0 rounded-md border border-white/30 bg-[#141414] p-2 text-white";
let nextRow=0;
function freshSet(repetitions=10,loadKg:number|null=null):DraftSet{
 return {key:++nextRow,kind:"working",repetitions:String(repetitions),loadKg:loadKg===null?"":String(loadKg),restSeconds:"",rir:"",rpe:""};
}
const optionalNumber=(v:string)=>v.trim()===""?null:Number(v);

export function FullSessionForm({planId,exercises}:{planId:string;exercises:PrescribedExercise[]}) {
 const [state,action,pending]=useActionState(recordFullTrainingSession,{message:""});
 const [rows,setRows]=useState<DraftExercise[]>(()=>exercises.map((e,i)=>({
   id:e.id,label:e.label,selected:i===0,
   sets:Array.from({length:Math.min(e.targetSets,30)},()=>freshSet(e.targetRepetitions,e.targetLoadKg))
 })));
 const [pse,setPse]=useState("");
 const requestIdRef=useRef<string|null>(null);
 const [submitted,setSubmitted]=useState(false);
 const [localError,setLocalError]=useState("");
 const selected=rows.filter(e=>e.selected);
 const payload=useMemo(()=>JSON.stringify({
   planId,sessionPse:optionalNumber(pse),
   executions:selected.map(e=>({
     exerciseId:e.id,
     sets:e.sets.map(s=>({
       kind:s.kind,repetitions:Number(s.repetitions),
       loadKg:optionalNumber(s.loadKg),restSeconds:optionalNumber(s.restSeconds),
       rir:optionalNumber(s.rir),rpe:optionalNumber(s.rpe)
     }))
   }))
 }),[planId,rows,pse]);
 function updateSet(exerciseId:string,key:number,prop:keyof Omit<DraftSet,"key">,value:string){
   setRows(prev=>prev.map(e=>e.id!==exerciseId?e:{...e,sets:e.sets.map(s=>s.key!==key?s:{...s,[prop]:value})}));
 }
 return <form action={action} onSubmit={event=>{const check=validateTrainingPayload(JSON.parse(payload));if(!check.ok){event.preventDefault();setLocalError(check.error??"Revise o treino antes de enviar.");return;}requestIdRef.current??=crypto.randomUUID();const field=event.currentTarget.elements.namedItem("requestId") as HTMLInputElement;field.value=requestIdRef.current;setLocalError("");setSubmitted(true);}} className="mt-4 space-y-4">
   <p className="text-sm text-slate-300">Escolha os exercícios realizados e registre todas as séries. Apenas um envio cria uma sessão concluída; este formulário não salva rascunhos.</p>
   <input type="hidden" name="session" value={payload}/>
   <input type="hidden" name="requestId" defaultValue=""/>
   {rows.map(ex=><section key={ex.id} className="rounded-lg border border-white/20 p-3">
     <label className="flex items-start gap-2 font-medium">
       <input aria-label={`Incluir ${ex.label}`} type="checkbox" checked={ex.selected} disabled={pending||submitted} onChange={e=>setRows(prev=>prev.map(v=>v.id===ex.id?{...v,selected:e.target.checked}:v))}/>
       <span>{ex.label}</span>
     </label>
     {ex.selected&&<div className="mt-4 space-y-3">
       {ex.sets.map((s,i)=><fieldset key={s.key} className="rounded-md border border-white/15 p-3">
         <legend className="px-1 text-xs font-semibold">Série {i+1}</legend>
         <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
           <label className="text-xs">Tipo
             <select value={s.kind} onChange={e=>updateSet(ex.id,s.key,"kind",e.target.value)} disabled={pending||submitted} className={css}>
               <option value="working">Trabalho</option><option value="warmup">Aquecimento</option><option value="approach">Aproximação</option>
             </select>
           </label>
           <label className="text-xs">Repetições
             <input required type="number" min="0" max="1000" step="1" value={s.repetitions} onChange={e=>updateSet(ex.id,s.key,"repetitions",e.target.value)} disabled={pending||submitted} className={css}/>
           </label>
           <label className="text-xs">Carga (kg)
             <input type="number" min="0" max="99999" step="any" value={s.loadKg} onChange={e=>updateSet(ex.id,s.key,"loadKg",e.target.value)} disabled={pending||submitted} className={css}/>
           </label>
           <label className="text-xs">Descanso (s)
             <input type="number" min="0" max="3600" step="1" value={s.restSeconds} onChange={e=>updateSet(ex.id,s.key,"restSeconds",e.target.value)} disabled={pending||submitted} className={css}/>
           </label>
           <label className="text-xs">RIR
             <input type="number" min="0" max="20" step="1" value={s.rir} onChange={e=>updateSet(ex.id,s.key,"rir",e.target.value)} disabled={pending||submitted} className={css}/>
           </label>
           <label className="text-xs">RPE (0–10)
             <input type="number" min="0" max="10" step="0.5" value={s.rpe} onChange={e=>updateSet(ex.id,s.key,"rpe",e.target.value)} disabled={pending||submitted} className={css}/>
           </label>
         </div>
         <button type="button" disabled={pending||submitted||ex.sets.length===1} onClick={()=>setRows(prev=>prev.map(v=>v.id!==ex.id?v:{...v,sets:v.sets.filter(x=>x.key!==s.key)}))} className="mt-2 text-xs underline disabled:opacity-40">Remover série</button>
       </fieldset>)}
       <button type="button" disabled={pending||submitted||ex.sets.length>=30||selected.reduce((n,e)=>n+e.sets.length,0)>=150} className="rounded border border-white/30 px-3 py-2 text-sm disabled:opacity-40" onClick={()=>setRows(prev=>prev.map(v=>v.id!==ex.id?v:{...v,sets:[...v.sets,freshSet()]}))}>Adicionar série</button>
     </div>}
   </section>)}
   <label className="block max-w-xs text-sm">PSE da sessão (CR10, opcional)
     <input value={pse} onChange={e=>setPse(e.target.value)} type="number" min="0" max="10" step="0.5" className={css} disabled={pending||submitted}/>
   </label>
   <p className="text-xs text-slate-300">Os campos vazios ficam sem informação; não serão convertidos em zero. A PSE da sessão é solicitada ao finalizar o treino. Confirme os registros antes de enviar.</p>
   <button disabled={pending||submitted||selected.length===0} type="submit" className="rounded-lg bg-[#0B5ED7] px-4 py-3 font-medium disabled:opacity-40">
     {pending?"Registrando sessão…":submitted?"Envio solicitado — confira o histórico":"Finalizar e registrar sessão"}
   </button>
   {localError&&<p role="alert" className="text-sm">{localError}</p>}
   <p role="status" className="text-sm">{state.message}</p>
   {submitted&&<p className="text-xs text-slate-300">Este envio usa uma chave estável para evitar duplicações se for repetido. O formulário permanece bloqueado até conferir o histórico; não crie uma nova sessão sem verificar o resultado.</p>}
 </form>;
}
