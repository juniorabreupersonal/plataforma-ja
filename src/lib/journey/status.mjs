// Projeção pura de etapas da jornada. Não concede autorização nem liberação clínica.
// RLS e validações de vínculo acontecem no servidor e no PostgreSQL.
const statusLabels={
 awaiting_professional_review:"Aguardando análise profissional",
 additional_information_needed:"Informações complementares solicitadas",
 reviewed:"Análise registrada pelo profissional"
};
/** @param {{care:any, intake?:any, plans?:any[], sessions?:any[]}} input */
export function buildCareJourney({care,intake,plans=[],sessions=[]}){
 const linked=plans.filter(p=>p.care_relationship_id===care.id);
 const activePlans=linked.filter(p=>p.status==="active");
 const planIds=new Set(linked.map(p=>p.id));
 const completedSessions=sessions.filter(s=>planIds.has(s.plan_id)&&s.status==="completed");
 let triage;
 if(!intake)triage={key:"not_started",label:"Triagem ainda não enviada"};
 else triage={key:intake.status,label:statusLabels[intake.status]??"Estado da triagem a confirmar"};
 return {
   careId:care.id,studentUserId:care.student_user_id,
   relationship:{key:care.status,label:care.status==="active"?"Vínculo ativo":"Vínculo não ativo"},
   triage,
   prescription:activePlans.length
     ?{key:"active",label:"Existe plano ativo aprovado no sistema"}
     :linked.length?{key:"pending",label:"Plano ainda não está ativo"}:{key:"none",label:"Nenhum plano disponível"},
   training:{key:completedSessions.length?"recorded":"not_recorded",
     label:completedSessions.length?"Há sessões concluídas registradas":"Nenhuma sessão concluída registrada",
     completedCount:completedSessions.length},
   hasReviewedIntake:intake?.status==="reviewed",
   // Nunca derivar liberação clínica, aptidão física ou autorização de prescrição desta projeção.
   professionalClearance:"not_determined_by_journey",
   plansCount:linked.length
 };
}
/** @param {{care?:any[], intakes?:any[], plans?:any[], sessions?:any[]}} input */
export function buildJourneys({care=[],intakes=[],plans=[],sessions=[]}){
 const intakeByCare=new Map(intakes.map(i=>[i.care_relationship_id,i]));
 return care.map(c=>buildCareJourney({care:c,intake:intakeByCare.get(c.id),plans,sessions}));
}
