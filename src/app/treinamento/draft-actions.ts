"use server";

import { revalidatePath } from "next/cache";
import { requirePanel } from "@/lib/panels/server";
import { trainingFeatureEnabled } from "@/lib/training/feature";
import { validateTrainingDraft } from "@/lib/training/draft-payload.mjs";

type Answer = {ok:boolean; message:string; draft?:{draftId:string;planId:string;planVersionId:string;revision:number;status:string;executions:unknown[]};sessionId?:string;status?:string};
const draftUiEnabled = trainingFeatureEnabled && process.env.JA_TRAINING_DRAFT_UI_ENABLED === "true";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function disabled():Answer {return {ok:false,message:"Diário em homologação isolada. Recurso desativado."};}
function failure(code?:string):Answer{
  if(code==="40001") return {ok:false,message:"Este treino foi alterado em outra aba. Recupere a versão salva antes de continuar."};
  if(code==="23505") return {ok:false,message:"Treino já finalizado com outra solicitação. Verifique o histórico."};
  if(code==="42501") return {ok:false,message:"Você não tem autorização para esta operação ou o vínculo foi encerrado."};
  return {ok:false,message:"Não foi possível confirmar a operação. Recarregue o treino antes de tentar novamente."};
}
export async function saveJaTrainingDraft(input:unknown):Promise<Answer>{
  if(!draftUiEnabled)return disabled();
  const parsed=validateTrainingDraft(input);
  if(!parsed.ok||!("value" in parsed)||!parsed.value)return {ok:false,message:"Revise os exercícios e séries do rascunho."};
  const v=parsed.value;
  const {client}=await requirePanel("student");
  try{
    const {data,error}=await client.rpc("ja_training_save_draft",{
      p_draft:v.draftId,p_plan:v.planId,p_plan_version:v.planVersionId,
      p_expected_revision:v.revision,p_executions:v.executions
    });
    if(error)return failure(error.code);
    revalidatePath("/aluno/treinamento");
    return {ok:true,message:"Progresso confirmado pelo servidor.",draft:{
      draftId:v.draftId,planId:v.planId,planVersionId:v.planVersionId,
      revision:Number(data.revision),status:"draft",executions:data.executions}};
  }catch{return failure();}
}
export async function getJaTrainingDraft(id:string):Promise<Answer>{
  if(!draftUiEnabled)return disabled();
  if(!uuid.test(id))return {ok:false,message:"Identificador de treino inválido."};
  const {client}=await requirePanel("student");
  try{
    const {data,error}=await client.rpc("ja_training_get_draft",{p_draft:id});
    if(error)return failure(error.code);
    return {ok:true,message:"Rascunho recuperado.",draft:{
      draftId:data.draftId,planId:data.planId,planVersionId:data.planVersionId,
      revision:Number(data.revision),status:data.status,executions:data.executions}};
  }catch{return failure();}
}
type Finish={draftId:string;revision:number;requestId:string;status:"completed"|"partial";sessionPse:number|null;note:string|null};
export async function finishJaTrainingDraft(input:Finish):Promise<Answer>{
  if(!draftUiEnabled)return disabled();
  if(!input || !uuid.test(input.draftId||"") || !uuid.test(input.requestId||"")
    || !Number.isSafeInteger(input.revision) || input.revision<1
    || !["completed","partial"].includes(input.status)
    || (input.sessionPse!==null && (typeof input.sessionPse!=="number" || !Number.isFinite(input.sessionPse) || input.sessionPse<0 || input.sessionPse>10))
    || (input.note!==null && (typeof input.note!=="string" || input.note.length>500 || input.status!=="partial")))
    return {ok:false,message:"Dados de encerramento inválidos."};
  const {client}=await requirePanel("student");
  try{
    const {data,error}=await client.rpc("ja_training_finish_draft_once",{
      p_draft:input.draftId,p_expected_revision:input.revision,
      p_request_id:input.requestId,p_end_status:input.status,
      p_session_pse:input.sessionPse,p_ending_note:input.note
    });
    if(error)return failure(error.code);
    revalidatePath("/aluno/treinamento");
    return {ok:true,message:"Treino encerrado e confirmado pelo servidor.",sessionId:data.sessionId,status:data.status};
  }catch{return failure();}
}
