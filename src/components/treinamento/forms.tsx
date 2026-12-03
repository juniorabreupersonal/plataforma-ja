"use client";

import { useActionState } from "react";
import { createTrainingDraft,approveTrainingDraft,recordTrainingSession } from "@/app/treinamento/actions";

const input="mt-1 block w-full rounded-lg border border-white/30 bg-[#141414] p-3 text-white";
const button="mt-3 rounded-lg border border-[#7B61C9] bg-[#0B5ED7] px-4 py-3 font-medium text-white disabled:opacity-50";
const field="block text-sm";

export function CreateDraftForm({ careId }:{ careId:string }) {
  const [state,action,pending]=useActionState(createTrainingDraft,{message:""});
  return <form action={action} className="mt-4 grid gap-3 sm:grid-cols-2">
    <input type="hidden" name="care" value={careId}/>
    <label className={field}>Nome do plano<input required maxLength={160} name="title" className={input} placeholder="Ex.: Mesociclo inicial"/></label>
    <label className={field}>Modelo de periodização<select name="model" className={input} defaultValue="custom">
      <option value="custom">Personalizado</option><option value="linear">Linear</option>
      <option value="undulating_weekly">Ondulatória semanal</option><option value="undulating_daily">Ondulatória diária</option>
      <option value="blocks">Por blocos</option><option value="autoregulatory">Autorregulada</option>
    </select></label>
    <label className={field}>Fase planejada<input required maxLength={120} name="phase" className={input} placeholder="Ex.: Semana de maior volume"/></label>
    <label className={field}>Exercício (identificador)<input required maxLength={120} name="exercise" className={input} placeholder="Ex.: supino-reto"/></label>
    <label className={field}>Variação<input required maxLength={120} name="variant" className={input} placeholder="Ex.: barra-livre"/></label>
    <label className={field}>Séries<input required type="number" min="1" max="30" defaultValue="3" name="sets" className={input}/></label>
    <label className={field}>Repetições por série<input required type="number" min="1" max="100" defaultValue="10" name="repetitions" className={input}/></label>
    <label className={field}>Carga planejada (kg; opcional)<input type="number" min="0" max="99999" step="any" name="loadKg" className={input}/></label>
    <label className={field}>Descanso (segundos; opcional)<input type="number" min="0" max="3600" step="1" name="restSeconds" className={input}/></label>
    <div className="sm:col-span-2"><button disabled={pending} className={button}>{pending?"Registrando rascunho…":"Criar rascunho"}</button><p role="status" className="mt-2 text-sm">{state.message}</p>
      <p className="text-xs text-slate-300">Nesta primeira interface, um exercício por rascunho. O profissional precisa aprovar o plano antes de o aluno registrar a execução.</p>
    </div>
  </form>;
}

export function ApproveDraftForm({ planId }:{planId:string}) {
  const [state,action,pending]=useActionState(approveTrainingDraft,{message:""});
  return <form action={action} className="mt-3"><input type="hidden" name="plan" value={planId}/>
    <button disabled={pending} className={button}>{pending?"Aprovando…":"Aprovar primeira versão"}</button>
    <p role="status" className="mt-2 text-sm">{state.message}</p>
  </form>;
}

export function RecordSessionForm({ planId, exerciseId, exerciseLabel }:{planId:string;exerciseId:string;exerciseLabel:string}) {
  const [state,action,pending]=useActionState(recordTrainingSession,{message:""});
  return <form action={action} className="mt-4 grid gap-3 sm:grid-cols-2">
    <input name="plan" type="hidden" value={planId}/><input name="exerciseId" type="hidden" value={exerciseId}/>
    <p className="sm:col-span-2 text-sm font-medium">{exerciseLabel}</p>
    <label className={field}>Tipo de série<select name="kind" defaultValue="working" className={input}>
      <option value="working">Trabalho</option><option value="warmup">Aquecimento</option><option value="approach">Aproximação</option>
    </select></label>
    <label className={field}>Repetições realizadas<input required name="repetitions" type="number" min="0" max="1000" step="1" className={input}/></label>
    <label className={field}>Carga (kg; opcional)<input name="loadKg" type="number" min="0" max="99999" step="any" className={input}/></label>
    <label className={field}>PSE da sessão (CR10; opcional)<input name="pse" type="number" min="0" max="10" step="0.5" className={input}/></label>
    <div className="sm:col-span-2"><button disabled={pending} className={button}>{pending?"Registrando…":"Registrar sessão demonstrativa de uma série"}</button>
      <p role="status" className="mt-2 text-sm">{state.message}</p>
      <p className="mt-2 text-xs text-slate-300">Versão inicial: cada envio cria uma sessão concluída com uma série. Não usar como diário de treino completo; ainda faltam séries múltiplas, retomada e correção auditada.</p>
    </div>
  </form>;
}
