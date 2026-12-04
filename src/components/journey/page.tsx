import Link from "next/link";
import {requirePanel} from "@/lib/panels/server";
import {intakeFeatureEnabled} from "@/lib/intake/feature";
import {trainingFeatureEnabled} from "@/lib/training/feature";
import {readAuthorizedJourneys} from "@/lib/journey/read";
import {JourneyOverview} from "@/components/journey/overview";
import {PanelShell,PanelCard} from "@/components/paineis/shell";

export async function JourneyPage({role}:{role:"student"|"professional"}){
 const {client,userId,permissions}=await requirePanel(role);
 const title=role==="student"?"Minha jornada JA":"Jornada dos alunos vinculados";
 // Both modules must be in the same isolated homologation environment to avoid
 // showing incomplete progress as if an evaluation had happened.
 if(!intakeFeatureEnabled||!trainingFeatureEnabled)return <PanelShell title={title} permissions={permissions}>
  <PanelCard title="Em preparação"><p>A visão integrada não está liberada neste ambiente. Não utilize dados reais.</p><Link className="mt-3 inline-block underline" href={role==="student"?"/aluno":"/profissional"}>Voltar ao painel</Link></PanelCard>
 </PanelShell>;
 const result=await readAuthorizedJourneys(client,role,userId);
 return <PanelShell title={title} permissions={permissions}>
  <PanelCard title="Etapas do acompanhamento">
   <p className="mb-4 text-sm text-slate-300">Ambiente de homologação com contas fictícias. O acompanhamento individual ocorre pelo WhatsApp e os registros são organizados nesta plataforma.</p>
   {result.error?<p role="alert">{result.error}</p>:<JourneyOverview role={role} rows={result.rows}/>}
  </PanelCard>
 </PanelShell>;
}
