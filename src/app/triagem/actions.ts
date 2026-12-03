"use server";
import {revalidatePath} from "next/cache";
import {requirePanel} from "@/lib/panels/server";
import {intakeFeatureEnabled} from "@/lib/intake/feature";
import {evaluateIntake} from "@/lib/intake/triagem-ja.mjs";
type Result={message:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function submitIntake(_previous:Result,form:FormData):Promise<Result>{
 if(!intakeFeatureEnabled)return {message:"Triagem indisponível neste ambiente."};
 const care=form.get("care");
 if(typeof care!=="string"||!uuid.test(care))return {message:"Vínculo de atendimento inválido."};
 if(form.get("consent")!=="yes")return {message:"Leia o aviso e escolha se deseja consentir antes de prosseguir."};
 const answers:Record<string,unknown>={};
 for(const key of ["goal","experience","equipment","painOrLimitation","medicalFollowup","recentSymptoms"]){
  answers[key]=form.get(key);
 }
 for(const key of ["availableDays","sessionMinutes"]){
  const v=form.get(key);
  answers[key]=typeof v==="string"&&/^\d+$/.test(v)?Number(v):null;
 }
 const additionalContext=form.get("additionalContext");
 if(typeof additionalContext==="string"&&additionalContext.trim())answers.additionalContext=additionalContext.trim();
 const check=evaluateIntake(answers);
 if(!check.ok)return {message:"Revise as respostas obrigatórias ou os valores informados."};
 const {client}=await requirePanel("student");
 try{
  const {error}=await client.rpc("ja_intake_submit",{p_care:care,p_answers:answers,p_consent:true});
  if(error)return {message:"Não foi possível confirmar a triagem. Verifique se já existe envio e procure seu profissional."};
  revalidatePath("/aluno/triagem");
  revalidatePath("/profissional/triagem");
  return {message:"Triagem registrada para análise profissional. Isso não constitui liberação para treinar."};
 }catch{return {message:"Não foi possível confirmar o envio. Consulte o histórico antes de tentar novamente."};}
}
export async function reviewIntake(_previous:Result,form:FormData):Promise<Result>{
 if(!intakeFeatureEnabled)return {message:"Revisão indisponível neste ambiente."};
 const intake=form.get("intake"),status=form.get("status"),note=form.get("note");
 if(typeof intake!=="string"||!uuid.test(intake)||
  (status!=="reviewed"&&status!=="additional_information_needed")||
  typeof note!=="string"||note.trim().length<1||note.trim().length>1500)
  return {message:"Revise os parâmetros e inclua uma anotação profissional."};
 const {client}=await requirePanel("professional");
 try{
  const {error}=await client.rpc("ja_intake_review",{p_intake:intake,p_status:status,p_review_note:note.trim()});
  if(error)return {message:"Revisão não confirmada. Verifique o vínculo e o estado da triagem."};
  revalidatePath("/profissional/triagem");
  return {message:"Análise profissional registrada. Avalie os próximos procedimentos individualmente."};
 }catch{return {message:"Erro de comunicação; não foi possível confirmar a revisão."};}
}
