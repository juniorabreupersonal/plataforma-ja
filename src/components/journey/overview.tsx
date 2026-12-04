import Link from "next/link";
import type {JourneyRow} from "@/lib/journey/read";

export function JourneyOverview({rows,role}:{rows:JourneyRow[];role:"student"|"professional"}){
 if(rows.length===0)return <p className="text-sm">Nenhum vínculo ativo disponível para apresentar uma jornada.</p>;
 return <div className="space-y-4">{rows.map(j=><section key={j.careId} className="rounded-lg border border-white/20 p-4">
  <h3 className="font-semibold">{role==="professional"?"Acompanhamento do aluno":"Meu acompanhamento"}</h3>
  {role==="professional"&&<p className="mt-1 break-all text-xs text-slate-300">Aluno vinculado: {j.studentUserId}</p>}
  <ol className="mt-3 grid gap-3 sm:grid-cols-2">
   <li className="rounded-md border border-white/15 p-3"><p className="text-xs text-slate-300">1. Vínculo</p><p className="mt-1 text-sm">{j.relationship.label}</p></li>
   <li className="rounded-md border border-white/15 p-3"><p className="text-xs text-slate-300">2. Triagem + Anamnese JA</p><p className="mt-1 text-sm">{j.triage.label}</p></li>
   <li className="rounded-md border border-white/15 p-3"><p className="text-xs text-slate-300">3. Treinamento prescrito</p><p className="mt-1 text-sm">{j.prescription.label}</p></li>
   <li className="rounded-md border border-white/15 p-3"><p className="text-xs text-slate-300">4. Acompanhamento</p><p className="mt-1 text-sm">{j.training.label}</p></li>
  </ol>
  <div className="mt-4 flex flex-wrap gap-4 text-sm">
   <Link className="underline" href={role==="student"?"/aluno/triagem":"/profissional/triagem"}>{role==="student"?"Consultar minha triagem":"Revisar triagem"}</Link>
   <Link className="underline" href={role==="student"?"/aluno/treinamento":"/profissional/treinamento"}>{role==="student"?"Consultar meus treinos":"Consultar prescrições e evolução"}</Link>
  </div>
  <p className="mt-3 text-xs text-slate-300">Esta visão informa apenas o andamento administrativo. Não comprova aptidão clínica, conclusão de avaliação complementar ou liberação automática para exercícios. Orientações individuais e feedback pelo WhatsApp; registros protegidos na Plataforma JA.</p>
 </section>)}</div>;
}
