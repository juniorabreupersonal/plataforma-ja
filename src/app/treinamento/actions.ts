"use server";

import { revalidatePath } from "next/cache";
import { requirePanel } from "@/lib/panels/server";
import { trainingFeatureEnabled } from "@/lib/training/feature";
import { validateTrainingPayload } from "@/lib/training/session-payload.mjs";

type Result = { message: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function stringValue(form: FormData, key: string, max: number) {
  const value = form.get(key);
  return typeof value === "string" && value.trim().length > 0 && value.trim().length <= max ? value.trim() : null;
}
function numberValue(form: FormData, key: string, min: number, max: number, integer: boolean) {
  const value = form.get(key);
  if (typeof value !== "string" || !value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max && (!integer || Number.isInteger(n)) ? n : null;
}
function blocked(): Result { return { message: "Recurso de treinamento indisponível neste ambiente." }; }

export async function createTrainingDraft(_state: Result, form: FormData): Promise<Result> {
  if (!trainingFeatureEnabled) return blocked();
  const care = stringValue(form,"care",36),title=stringValue(form,"title",160);
  const exerciseKey=stringValue(form,"exercise",120),variantKey=stringValue(form,"variant",120);
  const sets=numberValue(form,"sets",1,30,true), repetitions=numberValue(form,"repetitions",1,100,true);
  const loadKg=numberValue(form,"loadKg",0,99999,false),restSeconds=numberValue(form,"restSeconds",0,3600,true);
  const model=stringValue(form,"model",30),phase=stringValue(form,"phase",120);
  if (!care || !uuid.test(care) || !title || !exerciseKey || !variantKey ||
      sets===null || repetitions===null || !model || !phase ||
      !["linear","undulating_weekly","undulating_daily","blocks","autoregulatory","custom"].includes(model) ||
      (form.get("loadKg") !== "" && loadKg===null) || (form.get("restSeconds") !== "" && restSeconds===null))
    return {message:"Revise vínculo, modalidade de periodização e parâmetros do exercício."};
  const {client}=await requirePanel("professional");
  try {
    const {error}=await client.rpc("ja_training_create_plan",{
      p_care:care,p_title:title,p_model:model,p_phase:phase,
      p_exercises:[{exerciseKey,variantKey,sets,repetitions,loadKg,restSeconds}]
    });
    if (error) return {message:"Não foi possível criar o plano. Confira o vínculo e tente novamente."};
    revalidatePath("/profissional/treinamento");
    return {message:"Rascunho criado. Revise e aprove antes de disponibilizar ao aluno."};
  } catch { return {message:"Serviço indisponível. Nenhuma conclusão de gravação foi confirmada."}; }
}

export async function approveTrainingDraft(_state: Result, form: FormData): Promise<Result> {
  if (!trainingFeatureEnabled) return blocked();
  const plan=stringValue(form,"plan",36);
  if (!plan || !uuid.test(plan)) return {message:"Plano inválido."};
  const {client}=await requirePanel("professional");
  try {
    const {error}=await client.rpc("ja_training_approve_plan",{p_plan:plan});
    if (error) return {message:"Não foi possível aprovar. Verifique a versão e a autorização."};
    revalidatePath("/profissional/treinamento");
    return {message:"Primeira versão aprovada."};
  } catch { return {message:"Serviço indisponível. Não foi possível confirmar a aprovação."}; }
}

export async function recordTrainingSession(_state: Result, form: FormData): Promise<Result> {
  if (!trainingFeatureEnabled) return blocked();
  const plan=stringValue(form,"plan",36),exerciseId=stringValue(form,"exerciseId",36);
  const repetitions=numberValue(form,"repetitions",0,1000,true);
  const loadKg=numberValue(form,"loadKg",0,99999,false);
  const pse=numberValue(form,"pse",0,10,false);
  const kind=stringValue(form,"kind",20);
  if (!plan || !exerciseId || !uuid.test(plan) || !uuid.test(exerciseId)
      || repetitions===null || !kind || !["working","warmup","approach"].includes(kind)
      || (form.get("loadKg")!=="" && loadKg===null)
      || (form.get("pse")!=="" && pse===null))
    return {message:"Revise o plano, exercício, número de repetições, carga e esforço."};
  const {client}=await requirePanel("student");
  try {
    const {error}=await client.rpc("ja_training_record_session",{
      p_plan:plan,p_session_pse:pse,
      p_executions:[{exerciseId,sets:[{kind,repetitions,loadKg}]}]
    });
    if (error) return {message:"Não foi possível registrar. Verifique sua prescrição autorizada."};
    revalidatePath("/aluno/treinamento");
    return {message:"Sessão com uma série registrada. Confira seu histórico."};
  } catch { return {message:"Serviço indisponível. Não foi possível confirmar o registro."}; }
}

/** One atomic session; server validates again, RPC authorizes the real student. */
export async function recordFullTrainingSession(_state: Result, form: FormData): Promise<Result> {
  if (!trainingFeatureEnabled) return blocked();
  const serialized=form.get("session");
  if(typeof serialized!=="string"||serialized.length>50000) return {message:"Dados de sessão ausentes ou excessivos."};
  let payload: unknown;
  try { payload=JSON.parse(serialized); }
  catch { return {message:"Formato de sessão inválido."}; }
  const requestId=stringValue(form,"requestId",36);
  if(!requestId || !uuid.test(requestId)) return {message:"Identificador de envio inválido; não foi possível registrar."};
  const parsed=validateTrainingPayload(payload);
  if(!parsed.ok || !parsed.value) return {message:parsed.error??"Revise os dados da sessão."};
  const {client}=await requirePanel("student");
  try {
    const {error}=await client.rpc("ja_training_record_session_once",{
      p_request_id:requestId,
      p_plan:parsed.value.planId,
      p_session_pse:parsed.value.sessionPse,
      p_executions:parsed.value.executions
    });
    if(error) return {message:"Registro não confirmado. Confira sua prescrição e o vínculo; não reenvie antes de verificar o histórico."};
    revalidatePath("/aluno/treinamento");
    return {message:"Sessão completa registrada. Confira o histórico antes de iniciar outro treino."};
  } catch {
    return {message:"Não foi possível confirmar o registro. Confira o histórico para evitar duplicação."};
  }
}
