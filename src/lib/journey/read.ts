import "server-only";
import type { panelSession, PanelRole } from "@/lib/panels/server";
import { buildJourneys } from "@/lib/journey/status.mjs";

type Client=NonNullable<Awaited<ReturnType<typeof panelSession>>>["client"];
export type JourneyRow={
 careId:string;studentUserId:string;
 relationship:{key:string;label:string};
 triage:{key:string;label:string};
 prescription:{key:string;label:string};
 training:{key:string;label:string;completedCount:number};
 hasReviewedIntake:boolean;professionalClearance:string;plansCount:number;
};
type Result={rows:JourneyRow[];error:string|null};
export async function readAuthorizedJourneys(client:Client,role:Extract<PanelRole,"student"|"professional">,userId:string):Promise<Result>{
 const [careResult,intakesResult,plansResult,sessionsResult]=await Promise.all([
   client.from("care_relationships").select("id,student_user_id,professional_user_id,status")
     .eq(role==="student"?"student_user_id":"professional_user_id",userId).eq("status","active").limit(100),
   client.from("ja_intake_submissions").select("care_relationship_id,status").limit(100),
   client.from("ja_training_plans").select("id,care_relationship_id,status").limit(150),
   client.from("ja_training_sessions").select("id,plan_id,status").limit(500)
 ]);
 const results=[careResult,intakesResult,plansResult,sessionsResult],caps=[100,100,150,500];
 if(results.some((res,i)=>res.error||!Array.isArray(res.data)||res.data.length>=caps[i]))return {
  rows:[],error:"Não foi possível carregar a jornada completa. Nenhum dado parcial será apresentado."
 };
 const care=careResult.data??[],allowedCare=new Set(care.map(c=>c.id));
 const intakes=(intakesResult.data??[]).filter(x=>allowedCare.has(x.care_relationship_id));
 const plans=(plansResult.data??[]).filter(x=>allowedCare.has(x.care_relationship_id));
 const allowedPlans=new Set(plans.map(p=>p.id));
 const sessions=(sessionsResult.data??[]).filter(x=>allowedPlans.has(x.plan_id));
 try{return {rows:buildJourneys({care,intakes,plans,sessions}) as JourneyRow[],error:null};}
 catch{return {rows:[],error:"Não foi possível calcular as etapas do acompanhamento."};}
}
