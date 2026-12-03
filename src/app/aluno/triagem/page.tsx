import {Suspense} from "react";
import Link from "next/link";
import {requirePanel} from "@/lib/panels/server";
import {intakeFeatureEnabled} from "@/lib/intake/feature";
import {StudentTriageForm} from "@/components/triagem/triage-form";
import {PanelShell,PanelCard} from "@/components/paineis/shell";
async function Content(){
 const {client,userId,permissions}=await requirePanel("student");
 if(!intakeFeatureEnabled)return <PanelShell title="Triagem + Anamnese JA" permissions={permissions}>
  <PanelCard title="Em preparação"><p>Questionário desativado fora da homologação isolada. Não envie dados reais.</p><Link href="/aluno" className="underline">Voltar ao painel</Link></PanelCard>
 </PanelShell>;
 const [c,existing]=await Promise.all([
  client.from("care_relationships").select("id").eq("student_user_id",userId).eq("status","active").limit(30),
  client.from("ja_intake_submissions").select("id,care_relationship_id,status,submitted_at").limit(30)
 ]);
 const blocked=Boolean(c.error||existing.error);
 const already=new Set((existing.data??[]).map(x=>x.care_relationship_id));
 return <PanelShell title="Triagem + Anamnese JA" permissions={permissions}>
  <PanelCard title="Etapa 01 — Primeiras informações">
   <p className="text-sm">Registro experimental com contas fictícias. O atendimento e os retornos individuais ocorrerão pelo WhatsApp; os dados de triagem ficam no ambiente protegido.</p>
   {blocked?<p role="alert">Serviço indisponível; nenhuma resposta deve ser enviada.</p>:(c.data??[]).map(care=><section key={care.id} className="mt-4 border-t border-white/20 pt-4">
    {already.has(care.id)?<p>Triagem já enviada para este acompanhamento. Aguarde análise do profissional pelo canal combinado.</p>:<StudentTriageForm careId={care.id}/>}
   </section>)}
   {!blocked&&(c.data??[]).length===0&&<p className="mt-4">Nenhum vínculo ativo disponível para enviar a triagem.</p>}
  </PanelCard>
 </PanelShell>;
}
export default function Page(){return <Suspense fallback={<p>Verificando autorização…</p>}><Content/></Suspense>}
