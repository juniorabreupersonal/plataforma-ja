import { Suspense } from "react";
import Link from "next/link";
import { requirePanel } from "@/lib/panels/server";
import { trainingFeatureEnabled } from "@/lib/training/feature";
import { loadAuthorizedTrainingProgress } from "@/lib/training/read-progress";
import { TrainingProgress } from "@/components/treinamento/progress-chart";
import { PanelShell, PanelCard } from "@/components/paineis/shell";
import { CreateDraftForm, ApproveDraftForm } from "@/components/treinamento/forms";

type Care = {id:string;student_user_id:string;status:string};
type Plan = {id:string;care_relationship_id:string;title:string;status:string;created_at:string};

async function ProfessionalTrainingPageContent() {
  const {client,userId,permissions}=await requirePanel("professional");
  if(!trainingFeatureEnabled) return <PanelShell title="Treinamento JA — Profissional" permissions={permissions}>
    <PanelCard title="Módulo em preparação"><p>O registro de treinamento ainda não está liberado neste ambiente. Não envie informações reais.</p><Link className="mt-3 inline-block underline" href="/profissional">Voltar ao painel</Link></PanelCard>
  </PanelShell>;
  const [careResult,planResult]=await Promise.all([
    client.from("care_relationships").select("id,student_user_id,status").eq("professional_user_id",userId).eq("status","active").limit(50),
    client.from("ja_training_plans").select("id,care_relationship_id,title,status,created_at").limit(50)
  ]);
  const progress=await loadAuthorizedTrainingProgress(client);
  const care=(!careResult.error&&Array.isArray(careResult.data)?careResult.data:[]) as Care[];
  const plans=(!planResult.error&&Array.isArray(planResult.data)?planResult.data:[]) as Plan[];
  return <PanelShell title="Treinamento JA — Profissional" permissions={permissions}>
    <PanelCard title="Prescrever e aprovar">
      <p className="text-sm">Interface experimental de homologação. Só utilize vínculos e contas sintéticos. A criação e aprovação são verificadas novamente no banco.</p>
      {(careResult.error||planResult.error)&&<p role="alert" className="mt-3">Dados indisponíveis: nenhuma operação deve ser interpretada como concluída.</p>}
      {care.map(item=><section key={item.id} className="mt-5 rounded-lg border border-white/20 p-4">
        <h3 className="font-medium">Vínculo de aluno: <span className="break-all">{item.student_user_id}</span></h3>
        <CreateDraftForm careId={item.id}/>
      </section>)}
      {care.length===0&&<p className="mt-4 text-sm">Nenhum vínculo ativo disponível para prescrição.</p>}
    </PanelCard>
    <PanelCard title="Evolução dos alunos vinculados">
      {progress.error?<p role="alert">{progress.error}</p>:<TrainingProgress rows={progress.rows} viewer="professional"/>}
    </PanelCard>
    <PanelCard title="Planos criados">
      {plans.map(plan=><section key={plan.id} className="mt-3 rounded-lg border border-white/20 p-4">
        <h3 className="font-medium">{plan.title}</h3>
        <p className="text-sm">Estado: {plan.status} | Plano: <span className="break-all">{plan.id}</span></p>
        {plan.status==="draft"&&<ApproveDraftForm planId={plan.id}/>}
      </section>)}
      {plans.length===0&&<p className="text-sm">Ainda não há planos de treinamento autorizados disponíveis.</p>}
    </PanelCard>
  </PanelShell>;
}

export default function Page() {
  return <Suspense fallback={<p>Verificando autorização e carregando treinamento…</p>}><ProfessionalTrainingPageContent /></Suspense>;
}
