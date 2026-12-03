import {Suspense} from "react";
import Link from "next/link";
import {requirePanel} from "@/lib/panels/server";
import {intakeFeatureEnabled} from "@/lib/intake/feature";
import {ProfessionalTriageReview} from "@/components/triagem/triage-form";
import {PanelShell,PanelCard} from "@/components/paineis/shell";
async function Content(){
 const {client,permissions}=await requirePanel("professional");
 if(!intakeFeatureEnabled)return <PanelShell title="Triagem JA — Profissional" permissions={permissions}>
  <PanelCard title="Em preparação"><p>Análise indisponível fora da homologação isolada.</p><Link href="/profissional" className="underline">Voltar ao painel</Link></PanelCard>
 </PanelShell>;
 const intake=await client.from("ja_intake_submissions")
  .select("id,student_user_id,questionnaire_version,answers,status,submitted_at,review_note")
  .order("submitted_at",{ascending:false}).limit(50);
 return <PanelShell title="Triagem JA — Profissional" permissions={permissions}>
  <PanelCard title="Analisar respostas recebidas">
   <p className="text-sm">Registros visíveis exclusivamente conforme vínculo e regras de acesso. Não copie dados sensíveis para canais públicos. Analise todos os achados no contexto individual; nenhum item isolado fornece diagnóstico.</p>
   {intake.error?<p role="alert">Não foi possível carregar as triagens autorizadas.</p>:(intake.data??[]).map(x=><section key={x.id} className="mt-5 rounded-lg border border-white/20 p-4">
    <h3 className="font-medium">Aluno vinculado · <span className="break-all">{x.student_user_id}</span></h3>
    <p className="mt-2 text-sm">Etapa: {x.questionnaire_version} · Estado: {x.status} · Envio: {new Date(x.submitted_at).toLocaleString("pt-BR")}</p>
    <dl className="mt-3 grid gap-2 text-sm">{Object.entries(x.answers as Record<string,unknown>).map(([k,v])=><div key={k} className="grid gap-1 border-b border-white/10 pb-2"><dt className="font-medium">{k}</dt><dd className="break-words">{String(v)}</dd></div>)}</dl>
    {x.review_note&&<p className="mt-3 text-sm">Última anotação: {x.review_note}</p>}
    <ProfessionalTriageReview intakeId={x.id}/>
   </section>)}
   {!intake.error&&intake.data?.length===0&&<p className="mt-3">Ainda não há triagens disponíveis.</p>}
  </PanelCard>
 </PanelShell>;
}
export default function Page(){return <Suspense fallback={<p>Verificando autorização…</p>}><Content/></Suspense>}
