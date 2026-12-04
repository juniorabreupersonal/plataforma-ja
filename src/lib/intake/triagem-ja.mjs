// Método JA — Etapa 01: Triagem + Anamnese JA.
// Do not diagnose, clear a student for exercise, or infer causes from one answer.
export const intakeVersion="JA-INTAKE-001";
export const questions=[
 {id:"goal",label:"Qual é seu principal objetivo?",type:"choice",options:["hipertrofia","estetica","condicionamento","saude_bem_estar","retorno_atividade","outro"],required:true},
 {id:"experience",label:"Qual sua experiência com musculação?",type:"choice",options:["iniciante","retornando","regular"],required:true},
 {id:"availableDays",label:"Quantos dias da semana pode treinar?",type:"integer",min:1,max:7,required:true},
 {id:"sessionMinutes",label:"Quanto tempo tem por treino (minutos)?",type:"integer",min:15,max:180,required:true},
 {id:"equipment",label:"Onde pretende treinar?",type:"choice",options:["academia","casa_com_equipamentos","casa_sem_equipamentos","outro"],required:true},
 {id:"painOrLimitation",label:"Sente dor, desconforto ou alguma limitação durante atividades físicas?",type:"choice",options:["sim","nao","prefiro_discutir_com_profissional"],required:true,sensitive:true},
 {id:"medicalFollowup",label:"Algum profissional de saúde recomendou cuidados ou restrições para exercícios?",type:"choice",options:["sim","nao","nao_sei","prefiro_discutir_com_profissional"],required:true,sensitive:true},
 {id:"recentSymptoms",label:"Teve sintomas recentes ao esforço que gostaria de relatar, como tontura, falta de ar desproporcional ou dor no peito?",type:"choice",options:["sim","nao","prefiro_discutir_com_profissional"],required:true,sensitive:true},
 {id:"additionalContext",label:"Há algo mais que gostaria de conversar diretamente com o profissional?",type:"text",maxLength:500,required:false,sensitive:true}
];
const choices=Object.fromEntries(questions.filter(x=>x.type==="choice").map(q=>[q.id,new Set(q.options)]));
export function evaluateIntake(input){
 if(!input||typeof input!=="object"||Array.isArray(input))return {ok:false,errors:["Questionário inválido."]};
 const errors=[];
 for(const q of questions){
   const v=input[q.id];
   if(q.required&&(v===undefined||v===null||v==="")){errors.push("Campo obrigatório: "+q.id);continue;}
   if(v===undefined||v===null||v==="")continue;
   if(q.type==="choice"&&!choices[q.id]?.has(v))errors.push("Resposta inválida: "+q.id);
   if(q.type==="integer"&&(!Number.isInteger(v)||v<q.min||v>q.max))errors.push("Valor fora dos limites: "+q.id);
   if(q.type==="text"&&(typeof v!=="string"||v.length>q.maxLength))errors.push("Texto inválido: "+q.id);
 }
 if(errors.length)return {ok:false,errors};
 const needsProfessionalAnalysis=["painOrLimitation","medicalFollowup","recentSymptoms"].some(k=>input[k]!=="nao");
 return {ok:true,version:intakeVersion,route:needsProfessionalAnalysis?"professional_review":"continue_to_professional_assessment",
   flags:needsProfessionalAnalysis?["Análise individual antes de prescrever; não interpretar como diagnóstico."]:[],
   note:"Todas as respostas dependem de avaliação profissional. Nenhum estado equivale à liberação clínica para treinar."};
}
