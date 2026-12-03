"use client";
import {useActionState} from "react";
import {submitIntake,reviewIntake} from "@/app/triagem/actions";
import {questions} from "@/lib/intake/triagem-ja.mjs";
const field="mt-1 block w-full rounded-lg border border-white/30 bg-[#141414] p-3 text-white";
const labels:Record<string,string>={
 hipertrofia:"Hipertrofia",estetica:"Estética corporal",condicionamento:"Condicionamento físico",
 saude_bem_estar:"Saúde e bem-estar",retorno_atividade:"Retomar atividades",outro:"Outro",
 iniciante:"Estou começando",retornando:"Retornando após pausa",regular:"Treino regularmente",
 academia:"Academia",casa_com_equipamentos:"Casa com equipamentos",casa_sem_equipamentos:"Casa sem equipamentos",
 sim:"Sim",nao:"Não",nao_sei:"Não sei",prefiro_discutir_com_profissional:"Prefiro conversar diretamente com o profissional"
};
type Question={id:string;label:string;type:string;options?:string[];min?:number;max?:number;maxLength?:number;required?:boolean;sensitive?:boolean};
export function StudentTriageForm({careId}:{careId:string}){
 const [state,action,pending]=useActionState(submitIntake,{message:""});
 return <form action={action} className="mt-4 space-y-5">
  <input type="hidden" name="care" value={careId}/>
  <p className="text-sm text-slate-300">Etapa 01 — Triagem + Anamnese JA (versão inicial). Suas respostas serão analisadas pelo profissional, não por diagnóstico automático. Não descreva dados de terceiros.</p>
  {(questions as Question[]).map(q=><label key={q.id} className="block text-sm">
   {q.label} {q.required?"*":""}
   {q.type==="choice"?<select name={q.id} required={q.required} defaultValue="" className={field}>
    <option value="" disabled>Selecione uma resposta</option>
    {q.options?.map(opt=><option key={opt} value={opt}>{labels[opt]??opt}</option>)}
   </select>:q.type==="integer"?<input type="number" name={q.id} required={q.required} min={q.min} max={q.max} step="1" className={field}/>:<textarea name={q.id} maxLength={q.maxLength} rows={3} className={field}/>}
  </label>)}
  <section className="rounded-lg border border-white/30 p-4 text-sm">
   <h3 className="font-semibold">Aviso e consentimento — JA-INTAKE-CONSENT-001</h3>
   <p className="mt-2">Esta etapa coleta objetivos, disponibilidade e informações sobre limitações, sintomas e orientações de saúde para organizar sua avaliação e orientar a decisão do profissional responsável. O preenchimento é voluntário, mas sem esse registro não avançaremos nesta etapa pela plataforma. O profissional vinculado terá acesso às respostas para análise. O sistema deve manter controles de acesso e registros protegidos. Esta versão não autoriza divulgação de fotos, depoimentos ou dados de saúde para publicidade.</p>
   <p className="mt-2">Caso sinta sintomas preocupantes ou tenha dúvidas sobre sua segurança, não considere este formulário uma avaliação clínica ou liberação para exercício. Entre em contato com um serviço de saúde conforme a situação. O WhatsApp permanece canal de comunicação, não substitui os registros protegidos da plataforma.</p>
   <label className="mt-3 flex items-start gap-2"><input name="consent" value="yes" required type="checkbox"/> Li o aviso acima e concordo com o tratamento das respostas para a triagem e o acompanhamento profissional.</label>
  </section>
  <button disabled={pending} type="submit" className="rounded-lg bg-[#0B5ED7] px-4 py-3 font-semibold disabled:opacity-50">{pending?"Enviando…":"Enviar para análise profissional"}</button>
  <p role="status" className="text-sm">{state.message}</p>
 </form>;
}
export function ProfessionalTriageReview({intakeId}:{intakeId:string}){
 const [state,action,pending]=useActionState(reviewIntake,{message:""});
 return <form action={action} className="mt-3 grid gap-3">
  <input type="hidden" name="intake" value={intakeId}/>
  <label className="text-sm">Encaminhamento
   <select name="status" defaultValue="additional_information_needed" className={field}>
    <option value="additional_information_needed">Solicitar avaliação/informações complementares</option>
    <option value="reviewed">Análise registrada (não equivale a liberação clínica)</option>
   </select>
  </label>
  <label className="text-sm">Registro técnico do profissional
   <textarea name="note" required maxLength={1500} rows={4} className={field}/>
  </label>
  <button type="submit" disabled={pending} className="w-fit rounded-lg bg-[#0B5ED7] px-4 py-3 font-medium disabled:opacity-50">{pending?"Registrando…":"Registrar análise"}</button>
  <p role="status" className="text-sm">{state.message}</p>
 </form>;
}
