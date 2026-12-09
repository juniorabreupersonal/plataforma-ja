import { Suspense } from "react";
import Link from "next/link";
import { requirePanel } from "@/lib/panels/server";
import { trainingFeatureEnabled } from "@/lib/training/feature";
import { loadAuthorizedTrainingProgress } from "@/lib/training/read-progress";
import { TrainingProgress } from "@/components/treinamento/progress-chart";
import { PanelShell, PanelCard } from "@/components/paineis/shell";
import { FullSessionForm } from "@/components/treinamento/full-session-form";
import { TrainingDraftForm } from "@/components/treinamento/training-draft-form";

const draftUiEnabled = process.env.JA_TRAINING_DRAFT_UI_ENABLED === "true" &&
  process.env.JA_TRAINING_ALLOWED_ENVIRONMENT === "isolated-homologation";

type Plan={id:string;care_relationship_id:string;title:string;status:string};
type Version={id:string;plan_id:string;version_number:number;status:string;phase_label:string};
type Exercise={id:string;plan_version_id:string;exercise_key:string;variant_key:string;target_sets:number;target_repetitions:number;target_load_kg:number|null};
type Session={id:string;plan_id:string;performed_at:string|null;status:string;session_pse:number|null};

async function StudentTrainingPageContent() {
  const {client,permissions}=await requirePanel("student");
  if(!trainingFeatureEnabled) return <PanelShell title="Treinamento JA — Aluno" permissions={permissions}>
    <PanelCard title="Módulo em preparação"><p>O registro de treinamento não está liberado neste ambiente. Não envie dados reais.</p><Link href="/aluno" className="mt-3 inline-block underline">Voltar ao painel</Link></PanelCard>
  </PanelShell>;
  // RLS é a fonte de autorização: nenhum ID do aluno é aceito do navegador.
  const [plansResult,versionsResult,exercisesResult,sessionsResult]=await Promise.all([
    client.from("ja_training_plans").select("id,care_relationship_id,title,status").eq("status","active").limit(50),
    client.from("ja_training_plan_versions").select("id,plan_id,version_number,status,phase_label").in("status",["approved","superseded"]).limit(100),
    client.from("ja_training_plan_exercises").select("id,plan_version_id,exercise_key,variant_key,target_sets,target_repetitions,target_load_kg").limit(150),
    client.from("ja_training_sessions").select("id,plan_id,performed_at,status,session_pse").order("created_at",{ascending:false}).limit(30)
  ]);
  const progress=await loadAuthorizedTrainingProgress(client);
  const errors=[plansResult.error,versionsResult.error,exercisesResult.error,sessionsResult.error];
  const plans=(!plansResult.error&&Array.isArray(plansResult.data)?plansResult.data:[]) as Plan[];
  const versions=(!versionsResult.error&&Array.isArray(versionsResult.data)?versionsResult.data:[]) as Version[];
  const exercises=(!exercisesResult.error&&Array.isArray(exercisesResult.data)?exercisesResult.data:[]) as Exercise[];
  const sessions=(!sessionsResult.error&&Array.isArray(sessionsResult.data)?sessionsResult.data:[]) as Session[];
  return <PanelShell title="Treinamento JA — Aluno" permissions={permissions}>
    <PanelCard title="Registrar sessão">
      <p className="text-sm">Homologação com contas sintéticas. {draftUiEnabled?"Salve, retome e encerre seus treinos na interface experimental.":"Registre vários exercícios e séries em um único envio. Cada envio conclui uma sessão."}</p>
      {errors.some(Boolean)&&<p role="alert" className="mt-3">Alguns dados estão indisponíveis. Nenhum resultado ausente deve ser interpretado como zero.</p>}
      {plans.map(plan=>{
        const versionsOfPlan=versions.filter(v=>v.plan_id===plan.id).sort((a,b)=>b.version_number-a.version_number);
        const latest=versionsOfPlan.find(v=>v.status==="approved");
        const available=latest ? exercises.filter(e=>e.plan_version_id===latest.id):[];
        return <section key={plan.id} className="mt-5 rounded-lg border border-white/20 p-4">
          <h3 className="font-medium">{plan.title}</h3>
          <p className="mt-2 text-sm">{latest ? `Versão ${latest.version_number} • ${latest.phase_label}` : "Prescrição ainda não disponível"}</p>
          {available.length>0&&(draftUiEnabled&&latest?<TrainingDraftForm key={plan.id+latest.id} planId={plan.id} versionId={latest.id} exercises={available.map(e=>({id:e.id,label:`${e.exercise_key} • ${e.variant_key} | Meta: ${e.target_sets} × ${e.target_repetitions}`,targetSets:e.target_sets,targetRepetitions:e.target_repetitions,targetLoadKg:e.target_load_kg}))}/>:<FullSessionForm key={plan.id} planId={plan.id} exercises={available.map(e=>({id:e.id,label:`${e.exercise_key} • ${e.variant_key} | Meta: ${e.target_sets} × ${e.target_repetitions}`,targetSets:e.target_sets,targetRepetitions:e.target_repetitions,targetLoadKg:e.target_load_kg}))}/>)}
          {draftUiEnabled&&versionsOfPlan.filter(v=>v.status==="superseded").map(older=>{
            const oldExercises=exercises.filter(e=>e.plan_version_id===older.id);
            return oldExercises.length>0?<details key={older.id} className="mt-4 rounded-lg border border-white/20 p-3">
              <summary className="cursor-pointer text-sm">Recuperar rascunho de versão anterior {older.version_number} — {older.phase_label}</summary>
              <TrainingDraftForm key={plan.id+older.id} planId={plan.id} versionId={older.id} allowNew={false}
                exercises={oldExercises.map(e=>({id:e.id,label:`${e.exercise_key} • ${e.variant_key} | Meta: ${e.target_sets} × ${e.target_repetitions}`,targetSets:e.target_sets,targetRepetitions:e.target_repetitions,targetLoadKg:e.target_load_kg}))}/>
            </details>:null;
          })}
          {available.length===0&&<p className="mt-3 text-sm">Nenhum exercício aprovado disponível.</p>}
        </section>;
      })}
      {plans.length===0&&<p className="mt-4 text-sm">Nenhum plano ativo disponível no momento.</p>}
    </PanelCard>
    <PanelCard title="Evolução do treinamento">
      {progress.error?<p role="alert">{progress.error}</p>:<TrainingProgress rows={progress.rows} viewer="student"/>}
    </PanelCard>
    <PanelCard title="Histórico recente">
      <ul className="space-y-3">{sessions.map(s=><li key={s.id} className="rounded-lg border border-white/20 p-3 text-sm">
        {s.performed_at?new Date(s.performed_at).toLocaleString("pt-BR"):"Sem data de execução"} • {s.status} • PSE: {s.session_pse??"Não registrada"}
      </li>)}</ul>
      {sessions.length===0&&<p className="text-sm">Nenhuma sessão registrada.</p>}
      <p className="mt-3 text-xs">Os comparativos utilizam registros autorizados via RLS. Rascunhos não entram no histórico. A interface experimental depende de homologação completa.</p>
    </PanelCard>
  </PanelShell>;
}

export default function Page() {
  return <Suspense fallback={<p>Verificando autorização e carregando treinamento…</p>}><StudentTrainingPageContent /></Suspense>;
}
