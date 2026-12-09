"use client";

import {useMemo,useRef,useState} from "react";
import {saveJaTrainingDraft,getJaTrainingDraft,finishJaTrainingDraft} from "@/app/treinamento/draft-actions";

type Exercise={id:string;label:string;targetSets:number;targetRepetitions:number;targetLoadKg:number|null};
type Kind="warmup"|"approach"|"working";
type Series={key:string;kind:Kind;repetitions:string;loadKg:string;restSeconds:string;rir:string;rpe:string};
type Row={id:string;label:string;selected:boolean;sets:Series[]};
const css="mt-1 block w-full rounded border border-white/30 bg-[#141414] p-2 text-white";
const optionalNumber=(v:string)=>v.trim()===""?null:Number(v);
const fresh=(kind:Kind="working",reps="",load=""):Series=>({key:crypto.randomUUID(),kind,repetitions:reps,loadKg:load,restSeconds:"",rir:"",rpe:""});
const emptyRows=(items:Exercise[]):Row[]=>items.map(x=>({id:x.id,label:x.label,selected:false,sets:[]}));
function payloadRows(rows:Row[]){
  return rows.filter(r=>r.selected).map(r=>({exerciseId:r.id,sets:r.sets.map(s=>({
    kind:s.kind,repetitions:optionalNumber(s.repetitions),loadKg:optionalNumber(s.loadKg),
    restSeconds:optionalNumber(s.restSeconds),rir:optionalNumber(s.rir),rpe:optionalNumber(s.rpe)
  }))}));
}
type Saved={draftId:string;planId:string;planVersionId:string;revision:number;status:string;executions:unknown[]};
export function TrainingDraftForm({planId,versionId,exercises,allowNew=true}:{planId:string;versionId:string;exercises:Exercise[];allowNew?:boolean}){
  const [rows,setRows]=useState<Row[]>(()=>emptyRows(exercises));
  const [draftId,setDraftId]=useState("");
  const [resumeId,setResumeId]=useState("");
  const [revision,setRevision]=useState(0);
  const [phase,setPhase]=useState<"idle"|"unsaved"|"saving"|"saved"|"error"|"closed">("idle");
  const [message,setMessage]=useState("");
  const [pse,setPse]=useState("");
  const [closing,setClosing]=useState<"completed"|"partial">("completed");
  const [note,setNote]=useState("");
  const [busy,setBusy]=useState(false);
  const inFlight=useRef(false);
  const requestKey=useRef<string|null>(null);
  const [confirmedSession,setConfirmedSession]=useState("");
  const changed=()=>{setPhase("unsaved");setMessage("Alterações ainda não salvas no servidor.");requestKey.current=null;};
  const count=useMemo(()=>rows.filter(x=>x.selected).reduce((n,x)=>n+x.sets.length,0),[rows]);
  const selected=rows.filter(r=>r.selected);
  const send=async()=>{
    if(inFlight.current||phase==="closed"||(!draftId&&!allowNew))return;
    inFlight.current=true;setBusy(true);setPhase("saving");setMessage("Salvando no servidor…");
    try{
      const id=draftId||crypto.randomUUID();
      // Keep the ID even if the server commits but the response is lost.
      if(!draftId){setDraftId(id);setResumeId(id);}
      const result=await saveJaTrainingDraft({draftId:id,planId,planVersionId:versionId,revision,executions:payloadRows(rows)});
      if(result.ok&&result.draft){
        setDraftId(result.draft.draftId);setResumeId(result.draft.draftId);
        setRevision(result.draft.revision);setPhase("saved");
        setMessage("Progresso salvo e confirmado. Guarde o identificador para recuperar o treino.");
      }else{setPhase("error");setMessage(result.message);}
    }catch{setPhase("error");setMessage("Sem confirmação de salvamento. Recupere a revisão no servidor antes de reenviar.");}
    finally{inFlight.current=false;setBusy(false);}
  };
  const resume=async()=>{
    if(inFlight.current||!resumeId.trim())return;
    inFlight.current=true;setBusy(true);setMessage("Buscando o rascunho…");
    try{
      const result=await getJaTrainingDraft(resumeId.trim());
      if(!result.ok||!result.draft){setPhase("error");setMessage(result.message);return;}
      const saved=result.draft as Saved;
      if(saved.planId!==planId||saved.planVersionId!==versionId){
        setPhase("error");setMessage("Este rascunho pertence a outra versão da prescrição. Abra o plano original; nenhuma informação foi substituída.");return;
      }
      if(saved.status!=="draft"){setPhase("error");setMessage("Esta sessão já foi encerrada ou descartada.");return;}
      const all=Array.isArray(saved.executions)?saved.executions:[];
      const restored=exercises.map(x=>{
        const v=all.find(y=>!!y&&typeof y==="object"&&!Array.isArray(y)&&(y as {exerciseId?:string}).exerciseId===x.id) as {sets?:Array<{kind:Kind;repetitions:number|null;loadKg:number|null;restSeconds:number|null;rir:number|null;rpe:number|null}>}|undefined;
        return {id:x.id,label:x.label,selected:!!v,sets:(v?.sets||[]).map(s=>({
          key:crypto.randomUUID(),kind:s.kind,
          repetitions:s.repetitions===null?"":String(s.repetitions),
          loadKg:s.loadKg===null?"":String(s.loadKg),
          restSeconds:s.restSeconds===null?"":String(s.restSeconds),
          rir:s.rir===null?"":String(s.rir),rpe:s.rpe===null?"":String(s.rpe)
        }))};
      });
      setRows(restored);setDraftId(saved.draftId);setRevision(saved.revision);
      setPhase("saved");setMessage("Rascunho recuperado da revisão "+saved.revision+".");requestKey.current=null;
    }catch{setPhase("error");setMessage("Não foi possível confirmar a recuperação. Nenhum dado local foi substituído.");}
    finally{inFlight.current=false;setBusy(false);}
  };
  const finalize=async()=>{
    if(inFlight.current||phase!=="saved"||!draftId)return;
    if(!window.confirm(closing==="partial"?"Encerrar definitivamente esta sessão como parcialmente executada?":"Finalizar definitivamente esta sessão?"))return;
    inFlight.current=true;setBusy(true);setMessage("Confirmando encerramento no servidor…");
    try{
      requestKey.current??=crypto.randomUUID();
      const result=await finishJaTrainingDraft({
        draftId,revision,requestId:requestKey.current,status:closing,
        sessionPse:optionalNumber(pse),note:closing==="partial"?note||null:null
      });
      if(result.ok&&result.sessionId){
        setConfirmedSession(result.sessionId);setPhase("closed");
        setMessage("Sessão finalizada no servidor como "+(result.status==="partial"?"parcial":"concluída")+".");
      }else{setPhase("error");setMessage(result.message+" Antes de reenviar, confirme o estado pelo histórico.");}
    }catch{setPhase("error");setMessage("Encerramento não confirmado. Consulte o histórico antes de reenviar.");}
    finally{inFlight.current=false;setBusy(false);}
  };
  function changeSet(id:string,key:string,field:keyof Omit<Series,"key">,value:string){
    setRows(v=>v.map(r=>r.id===id?{...r,sets:r.sets.map(s=>s.key===key?{...s,[field]:value}:s)}:r));changed();
  }
  return <section className="mt-4 space-y-4 rounded-xl border border-white/25 p-4">
    <h4 className="font-semibold">Diário JA — salvar e retomar</h4>
    <p className="text-sm text-slate-300">Homologação isolada. Salve antes de sair. Rascunhos não contam como treinos concluídos.</p>
    {!allowNew&&<p className="text-sm">Versão substituída: apenas retome rascunhos existentes desta versão. Não é permitido começar um treino novo nela.</p>}
    <p role="status" aria-live="polite" className="text-sm">{message||"Nenhuma gravação confirmada nesta tela."}</p>
    <p className="text-xs">Estado: <strong>{phase==="saving"?"Salvando":phase==="saved"?"Salvo":phase==="closed"?"Encerrado":phase==="error"?"Verificar gravação":"Não salvo"}</strong> • Revisão {revision||"ainda não criada"}</p>
    {draftId&&<div className="text-xs break-all">Identificador de retomada: <code>{draftId}</code></div>}
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex-1 min-w-52 text-xs">Identificador de rascunho
        <input className={css} value={resumeId} onChange={e=>setResumeId(e.target.value)} placeholder="UUID salvo anteriormente" disabled={busy||phase==="closed"}/>
      </label>
      <button type="button" onClick={resume} disabled={busy||phase==="closed"} className="rounded border px-3 py-2 text-sm disabled:opacity-50">Recuperar rascunho</button>
    </div>
    {rows.map(ex=><div key={ex.id} className="rounded border border-white/20 p-3">
      <label className="flex gap-2 text-sm"><input type="checkbox" checked={ex.selected} disabled={busy||phase==="closed"} onChange={e=>{setRows(v=>v.map(r=>r.id===ex.id?{...r,selected:e.target.checked}:r));changed();}}/> {ex.label}</label>
      {ex.selected&&<>
        {ex.sets.map((s,i)=><fieldset key={s.key} className="mt-3 rounded border border-white/20 p-3">
          <legend className="text-xs">Série {i+1}</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <label className="text-xs">Tipo<select className={css} value={s.kind} disabled={busy||phase==="closed"} onChange={e=>changeSet(ex.id,s.key,"kind",e.target.value)}><option value="working">Trabalho</option><option value="warmup">Aquecimento</option><option value="approach">Aproximação</option></select></label>
            {(["repetitions","loadKg","restSeconds","rir","rpe"] as const).map(field=><label key={field} className="text-xs">{({repetitions:"Repetições",loadKg:"Carga (kg)",restSeconds:"Descanso (s)",rir:"RIR",rpe:"RPE"} as const)[field]}
              <input type="number" min="0" step={field==="repetitions"||field==="restSeconds"||field==="rir"?"1":"any"} className={css} value={s[field]} disabled={busy||phase==="closed"} onChange={e=>changeSet(ex.id,s.key,field,e.target.value)}/></label>)}
          </div>
          <button type="button" className="mt-2 text-xs underline" disabled={busy||phase==="closed"} onClick={()=>{setRows(v=>v.map(r=>r.id===ex.id?{...r,sets:r.sets.filter(t=>t.key!==s.key)}:r));changed();}}>Remover série</button>
        </fieldset>)}
        <button type="button" disabled={busy||phase==="closed"||ex.sets.length>=30||count>=150} className="mt-3 rounded border px-3 py-2 text-xs disabled:opacity-50" onClick={()=>{setRows(v=>v.map(r=>r.id===ex.id?{...r,sets:[...r.sets,fresh()]}:r));changed();}}>Adicionar série</button>
      </>}
    </div>)}
    <button type="button" onClick={send} disabled={busy||phase==="closed"||(!allowNew&&!draftId)||selected.length>30||count>150} className="rounded bg-[#0B5ED7] px-4 py-3 text-sm font-medium disabled:opacity-50">Salvar progresso</button>
    <div className="space-y-3 border-t border-white/25 pt-4">
      <h5 className="font-medium">Encerrar definitivamente</h5>
      <label className="block text-sm">Tipo de encerramento<select className={css} value={closing} disabled={busy||phase==="closed"} onChange={e=>{setClosing(e.target.value as "completed"|"partial");requestKey.current=null;}}><option value="completed">Treino concluído</option><option value="partial">Treino encerrado parcialmente</option></select></label>
      <label className="block text-sm">PSE da sessão (CR10, opcional)<input type="number" min="0" max="10" step="0.5" value={pse} disabled={busy||phase==="closed"} className={css} onChange={e=>{setPse(e.target.value);requestKey.current=null;}}/></label>
      {closing==="partial"&&<label className="block text-sm">Observação opcional (até 500 caracteres)<textarea className={css} maxLength={500} value={note} disabled={busy||phase==="closed"} onChange={e=>{setNote(e.target.value);requestKey.current=null;}}/></label>}
      <p className="text-xs text-slate-300">Para encerrar, informe todas as repetições registradas e ao menos uma série de trabalho. O encerramento parcial é definitivo e registra somente o que foi executado.</p>
      <button type="button" onClick={finalize} disabled={busy||phase!=="saved"} className="rounded border border-white/50 px-4 py-3 text-sm disabled:opacity-40">Encerrar sessão salva</button>
      {confirmedSession&&<p className="break-all text-xs">Sessão confirmada: {confirmedSession}</p>}
    </div>
  </section>;
}
