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
 const [chartMeasure,setChartMeasure]=useState<"absolute"|"percent">("absolute");
 const [showGraph,setShowGraph]=useState(true);
 const [showTable,setShowTable]=useState(true);
 const [showAbsolute,setShowAbsolute]=useState(true);
 const [showPercent,setShowPercent]=useState(true);
 const key=keys.includes(selection)?selection:keys[0];
 const series=useMemo(()=>(key?progressSeries(rows,key,metric):[]) as (TrainingHistoryRow & {value:number|null;percentageDelta:number|null;absoluteDelta:number|null;change:string})[],[rows,key,metric]);
 const percentChart=chartMeasure==="percent"&&metrics[metric].percentage;
 const values=series.map(x=>percentChart?x.percentageDelta:x.value).filter((x):x is number=>typeof x==="number"&&Number.isFinite(x));
 const min=Math.min(0,...values),max=Math.max(1,...values);
 const project=(n:number)=>150-((n-min)/(max-min))*118;
 const baselineY=project(0);
 const label=rows.find(r=>r.comparisonKey===key);
 const canPercent=metrics[metric].percentage&&showPercent;
 const points=series.map((r,i)=>{const value=percentChart?r.percentageDelta:r.value;return {x:series.length===1?175:35+(i*285)/(series.length-1),y:value===null?null:project(value),valid:value!==null};});
 const lineSegments:(typeof points)[]=[];
 for(const point of points){if(point.valid){if(lineSegments.length===0||lineSegments[lineSegments.length-1].at(-1)?.valid===false)lineSegments.push([]);lineSegments[lineSegments.length-1].push(point)}else{lineSegments.push([point])}}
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
    <label className="block text-sm">Escala do gráfico
     <select className="mt-1 w-full rounded border border-white/30 bg-[#141414] p-2" value={metrics[metric].percentage?chartMeasure:"absolute"} onChange={e=>setChartMeasure(e.target.value as "absolute"|"percent")}>
      <option value="absolute">Valores absolutos</option>{metrics[metric].percentage&&<option value="percent">Variação percentual</option>}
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
    <svg viewBox="0 0 350 185" className="min-w-[280px] w-full" role="img" aria-label={`Gráfico de ${metrics[metric].title}, ${series.length} registros em ${percentChart?"percentuais":"valores absolutos"}; dados detalhados na tabela quando exibida`}>
      {[0,1,2,3].map(i=><line key={i} x1="25" x2="330" y1={35+i*37} y2={35+i*37} stroke="currentColor" opacity=".13"/>)}
      <line x1="25" x2="330" y1={baselineY} y2={baselineY} stroke="currentColor" opacity=".55" strokeDasharray="4 4"/>
      {chart==="line"&&lineSegments.map((segment,index)=>segment.length>=2?<polyline key={index} fill="none" stroke="#0B5ED7" strokeWidth="3" points={segment.map(p=>`${p.x},${p.y}`).join(" ")}/>:null)}
      {points.map((p,i)=><g key={series[i].id}>
        {p.valid&&p.y!==null&&(chart==="bar"?<rect x={p.x-9} y={Math.min(p.y,baselineY)} width="18" height={Math.max(1,Math.abs(baselineY-p.y))} fill="#0B5ED7"/>:<circle cx={p.x} cy={p.y} r="4" fill="#7B61C9"/>)}
        <text x={p.x} y="173" fontSize="10" textAnchor="middle" fill="currentColor">{i+1}</text>
      </g>)}
    </svg>
    <p className="text-xs text-slate-300">Eixo horizontal: ordem cronológica das execuções. Eixo vertical: {percentChart?"variação percentual desde a referência":"valor absoluto de "+metrics[metric].title}. Os valores ausentes não são tratados como zero; consulte a tabela detalhada.</p>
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
       {canPercent&&<td className="p-2">{r.value===null?"Indisponível":i===0?"Referência":r.percentageDelta===null?"Indisponível":`${r.percentageDelta>0?"+":""}${labelNumber(r.percentageDelta,"%")}`}</td>}
      </tr>)}</tbody>
    </table>
   </div>}
   <p className="text-xs text-slate-300">* A referência de prescrição só é diretamente exibida para número de séries ou carga por série. Outros indicadores não possuem meta equivalente nesta versão. Percentual = (atual − primeiro valor disponível) ÷ |primeiro valor disponível| × 100; indisponível quando a base é zero ou falta informação. Volume-carga (kg·reps) é descritivo, não uma medida direta de hipertrofia.</p>
   <p className="text-xs text-slate-300">Preferências de gráfico desta tela ainda são temporárias, por painel; serão persistidas individualmente após revisão do fluxo de armazenamento.</p>
  </>}
 </section>;
}
