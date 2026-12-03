"use client";

import { useMemo, useState } from "react";
import { progressSeries } from "@/lib/training/progress-history.mjs";
import type { TrainingHistoryRow } from "@/lib/training/read-progress";

type Metric="workingSets"|"workingRepetitions"|"maxLoadKg"|"volumeLoadKgReps"|"sessionPse";
const metrics:Record<Metric,{title:string;unit:string;percentage:boolean}>={
  workingSets:{title:"Séries de trabalho",unit:"séries",percentage:true},
  workingRepetitions:{title:"Repetições totais de trabalho",unit:"reps",percentage:true},
  maxLoadKg:{title:"Maior carga utilizada em uma série",unit:"kg",percentage:true},
  volumeLoadKgReps:{title:"Volume-carga descritivo",unit:"kg·reps",percentage:true},
  sessionPse:{title:"PSE da sessão (CR10)",unit:"pontos",percentage:false},
};
function labelNumber(value:number|null|undefined,unit=""){
 return value==null||!Number.isFinite(value)?"Não informado":new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2}).format(value)+(unit?" "+unit:"");
}
function phaseIsRecovery(phase:string){
 return /recupera|deload|descarga|regener/i.test(phase.normalize("NFD").replace(/[\u0300-\u036f]/g,""));
}
export function TrainingProgress({rows,viewer}:{rows:TrainingHistoryRow[];viewer:"student"|"professional"}){
 const keys=useMemo(()=>[...new Set(rows.filter(r=>r.status==="completed").map(r=>r.comparisonKey))], [rows]);
 const [selection,setSelection]=useState("");
 const [metric,setMetric]=useState<Metric>("maxLoadKg");
 const [chart,setChart]=useState<"bar"|"line">("line");
 const [showGraph,setShowGraph]=useState(true);
 const [showTable,setShowTable]=useState(true);
 const [showAbsolute,setShowAbsolute]=useState(true);
 const [showPercent,setShowPercent]=useState(true);
 const key=keys.includes(selection)?selection:keys[0];
 const series=useMemo(()=>key?progressSeries(rows,key,metric):[],[rows,key,metric]);
 const values=series.map(x=>x.value).filter((x):x is number=>typeof x==="number"&&Number.isFinite(x));
 const max=Math.max(...values,1);
 const label=rows.find(r=>r.comparisonKey===key);
 const canPercent=metrics[metric].percentage&&showPercent;
 const points=series.map((r,i)=>({x:series.length===1?175:35+(i*285)/(series.length-1),y:150-(r.value??0)/max*118,valid:r.value!==null}));
 const reference=(r:TrainingHistoryRow)=>metric==="maxLoadKg"?r.targetLoadKg:metric==="workingSets"?r.targetSets:null;
 return <section className="space-y-4" aria-labelledby={`progress-${viewer}`}>
  <h3 id={`progress-${viewer}`} className="text-lg font-semibold">Comparativo de evolução</h3>
  <p className="text-sm text-slate-300">Registros autorizados do treinamento. Aumento ou redução numérica não comprova ganho ou perda de força, hipertrofia ou qualidade do treino. Fases de recuperação precisam ser interpretadas no planejamento.</p>
  {keys.length===0?<p className="text-sm">Ainda não há sessões concluídas com séries de exercício disponíveis para comparação.</p>:<>
   <div className="grid gap-3 sm:grid-cols-2">
    <label className="block text-sm">Plano e exercício
     <select className="mt-1 w-full rounded border border-white/30 bg-[#141414] p-2" value={key} onChange={e=>setSelection(e.target.value)}>
       {keys.map(k=>{const r=rows.find(x=>x.comparisonKey===k);return <option key={k} value={k}>{r?.planTitle} · {r?.exerciseKey} ({r?.variantKey})</option>})}
     </select>
    </label>
    <label className="block text-sm">Variável
     <select className="mt-1 w-full rounded border border-white/30 bg-[#141414] p-2" value={metric} onChange={e=>setMetric(e.target.value as Metric)}>
       {(Object.entries(metrics) as [Metric,typeof metrics[Metric]][]).map(([k,v])=><option key={k} value={k}>{v.title}</option>)}
     </select>
    </label>
    <label className="block text-sm">Gráfico
     <select className="mt-1 w-full rounded border border-white/30 bg-[#141414] p-2" value={chart} onChange={e=>setChart(e.target.value as "bar"|"line")}>
       <option value="line">Linhas</option><option value="bar">Barras</option>
     </select>
    </label>
    <div className="flex flex-wrap items-center gap-3 text-sm">
     <label><input type="checkbox" checked={showGraph} onChange={e=>setShowGraph(e.target.checked)}/> Gráfico</label>
     <label><input type="checkbox" checked={showTable} onChange={e=>setShowTable(e.target.checked)}/> Tabela</label>
     <label><input type="checkbox" checked={showAbsolute} onChange={e=>setShowAbsolute(e.target.checked)}/> Absolutos</label>
     <label><input type="checkbox" checked={showPercent} onChange={e=>setShowPercent(e.target.checked)} disabled={!metrics[metric].percentage}/> Percentuais</label>
    </div>
   </div>
   <p className="text-sm">Exercício: <strong>{label?.exerciseKey}</strong> · Variação: {label?.variantKey}. Comparação apenas dentro do mesmo plano e variação.</p>
   {showGraph&&<div className="overflow-x-auto rounded-lg border border-white/20 p-3">
    <svg viewBox="0 0 350 185" className="min-w-[280px] w-full" role="img" aria-label={`Gráfico de ${metrics[metric].title}, ${series.length} registros; dados detalhados na tabela quando exibida`}>
      {[0,1,2,3].map(i=><line key={i} x1="25" x2="330" y1={35+i*37} y2={35+i*37} stroke="currentColor" opacity=".13"/>)}
      {chart==="line"&&points.filter(p=>p.valid).length>=2&&<polyline fill="none" stroke="#0B5ED7" strokeWidth="3" points={points.map(p=>p.valid?`${p.x},${p.y}`:null).filter(Boolean).join(" ")}/>}
      {points.map((p,i)=><g key={series[i].id}>
        {p.valid&&(chart==="bar"?<rect x={p.x-9} y={p.y} width="18" height={150-p.y} fill="#0B5ED7"/>:<circle cx={p.x} cy={p.y} r="4" fill="#7B61C9"/>)}
        <text x={p.x} y="173" fontSize="10" textAnchor="middle" fill="currentColor">{i+1}</text>
      </g>)}
    </svg>
    <p className="text-xs text-slate-300">Eixo horizontal: ordem cronológica das execuções. Os valores ausentes não são tratados como zero; consulte a tabela detalhada.</p>
   </div>}
   {showTable&&<div className="overflow-x-auto">
    <table className="min-w-[560px] w-full text-left text-sm">
     <caption className="py-2 text-left">Registros de {metrics[metric].title} — {metrics[metric].unit}</caption>
     <thead><tr className="border-b border-white/20"><th scope="col" className="p-2">Execução</th><th scope="col" className="p-2">Fase/versão</th>{showAbsolute&&<th scope="col" className="p-2">Realizado</th>}{showAbsolute&&<th scope="col" className="p-2">Prescrito*</th>}{canPercent&&<th scope="col" className="p-2">Variação desde a base</th>}</tr></thead>
     <tbody>{series.map((r,i)=><tr key={r.id} className="border-b border-white/10">
       <td className="p-2">{r.performedAt?new Date(r.performedAt).toLocaleString("pt-BR"):`Registro ${i+1}`}</td>
       <td className="p-2">{r.phase} · v{r.version}{phaseIsRecovery(r.phase)?" (recuperação planejada)":""}</td>
       {showAbsolute&&<td className="p-2">{labelNumber(r.value,metrics[metric].unit)}</td>}
       {showAbsolute&&<td className="p-2">{labelNumber(reference(r),metric==="maxLoadKg"?"kg":metric==="workingSets"?"séries":"")}</td>}
       {canPercent&&<td className="p-2">{i===0?"Referência":r.percentageDelta===null?"Indisponível":`${r.percentageDelta>0?"+":""}${labelNumber(r.percentageDelta,"%")}`}</td>}
      </tr>)}</tbody>
    </table>
   </div>}
   <p className="text-xs text-slate-300">* A referência de prescrição só é diretamente exibida para número de séries ou carga por série. Outros indicadores não possuem meta equivalente nesta versão. Percentual = (atual − primeiro valor disponível) ÷ |primeiro valor disponível| × 100; indisponível quando a base é zero ou falta informação. Volume-carga (kg·reps) é descritivo, não uma medida direta de hipertrofia.</p>
   <p className="text-xs text-slate-300">Preferências de gráfico desta tela ainda são temporárias, por painel; serão persistidas individualmente após revisão do fluxo de armazenamento.</p>
  </>}
 </section>;
}
