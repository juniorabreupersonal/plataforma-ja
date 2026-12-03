"use client";

import { useState } from "react";
import { compareSessions, describeChange } from "@/lib/training/comparison.mjs";

type Metric = "load" | "repetitions" | "sets" | "rest" | "pse";
type Session = { week: string; exerciseId: string; variant: string; unit: string; load: number; repetitions: number; sets: number; rest: number; pse: number; phase: string };
const sessions: Session[] = [
  {week:"S1",exerciseId:"squat",variant:"livre",unit:"kg",load:20,repetitions:12,sets:4,rest:90,pse:7,phase:"Volume"},
  {week:"S2",exerciseId:"squat",variant:"livre",unit:"kg",load:25,repetitions:10,sets:4,rest:105,pse:8,phase:"Intensidade"},
  {week:"S3",exerciseId:"squat",variant:"livre",unit:"kg",load:27.5,repetitions:8,sets:3,rest:120,pse:8,phase:"Intensidade"},
  {week:"S4",exerciseId:"squat",variant:"livre",unit:"kg",load:20,repetitions:10,sets:2,rest:90,pse:6,phase:"Recuperação planejada"},
];
const definitions: Record<Metric,{label:string;unit:string}> = {
  load:{label:"Carga utilizada",unit:"kg"},
  repetitions:{label:"Repetições por série",unit:"reps"},
  sets:{label:"Séries executadas",unit:"séries"},
  rest:{label:"Descanso",unit:"segundos"},
  pse:{label:"PSE de sessão",unit:"0–10"},
};
function renderNumber(n: number | null, unit = "") {
  if (n === null) return "Indisponível";
  return new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2}).format(n) + (unit ? " " + unit : "");
}
export function TrainingEvolutionPreview() {
  const [metric,setMetric]=useState<Metric>("load");
  const [style,setStyle]=useState<"bars"|"line">("bars");
  const [showTable,setShowTable]=useState(true);
  const [showChart,setShowChart]=useState(true);
  const [showAbsolute,setShowAbsolute]=useState(true);
  const [showPercentage,setShowPercentage]=useState(true);
  const [prescribed,setPrescribed]=useState(false);
  const [view,setView]=useState<"student"|"professional">("student");
  const values=sessions.map(s=>s[metric]);
  const max=Math.max(...values,1);
  const last=compareSessions(sessions[0],sessions[3],metric);
  const comparison=last.comparison;
  const polyline=values.map((n,i)=>`${52+i*75},${155-n/max*110}`).join(" ");
  return <section className="rounded-2xl border border-white/20 bg-[#1E1E1E] p-5 text-white sm:p-8" aria-labelledby="evolution-heading">
    <h2 id="evolution-heading" className="text-2xl font-semibold">Evolução do Treinamento JA</h2>
    <p className="mt-2 text-sm text-slate-300">Demonstração com dados fictícios. Nenhum registro é salvo ou consultado. A mudança numérica não prova força ou hipertrofia.</p>
    <div className="mt-5 grid gap-4 sm:grid-cols-2">
      <label className="flex flex-col gap-2 text-sm">Visualização simulada
        <select value={view} onChange={e=>setView(e.target.value as "student"|"professional")} className="rounded-lg border border-white/30 bg-[#080808] p-3">
          <option value="student">Aluno</option><option value="professional">Profissional</option>
        </select>
      </label>
      <label className="flex flex-col gap-2 text-sm">Variável
        <select value={metric} onChange={e=>setMetric(e.target.value as Metric)} className="rounded-lg border border-white/30 bg-[#080808] p-3">
          {Object.entries(definitions).map(([key,definition])=><option value={key} key={key}>{definition.label}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-2 text-sm">Formato
        <select value={style} onChange={e=>setStyle(e.target.value as "bars"|"line")} className="rounded-lg border border-white/30 bg-[#080808] p-3">
          <option value="bars">Barras</option><option value="line">Linhas</option>
        </select>
      </label>
      <div className="flex flex-wrap gap-4 items-end text-sm">
        <label className="flex gap-2"><input type="checkbox" checked={showChart} onChange={e=>setShowChart(e.target.checked)}/> Gráfico</label>
        <label className="flex gap-2"><input type="checkbox" checked={showTable} onChange={e=>setShowTable(e.target.checked)}/> Tabela</label>
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex gap-2"><input type="checkbox" checked={showAbsolute} onChange={e=>setShowAbsolute(e.target.checked)}/> Valores absolutos</label>
        <label className="flex gap-2"><input type="checkbox" checked={showPercentage} onChange={e=>setShowPercentage(e.target.checked)}/> Percentuais</label>
      </div>
      <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={prescribed} onChange={e=>setPrescribed(e.target.checked)}/> Exibir referência prescrita (exemplo)</label>
    </div>
    <p className="mt-4 text-xs text-slate-300">Os controles desta prévia são locais. A preferência independente e persistente de cada perfil dependerá de autenticação e banco de dados, ainda não implementados.</p>
    {showChart && <div className="mt-6 overflow-x-auto rounded-xl border border-white/15 p-3" role="img" aria-label={`Gráfico de ${definitions[metric].label}: ${sessions.map((s,i)=>s.week+" "+values[i]).join(", ")}`}>
      <svg viewBox="0 0 360 190" className="min-w-[300px] w-full" aria-hidden="true">
        {[0,1,2,3].map(i=><line key={i} x1="30" x2="350" y1={45+i*35} y2={45+i*35} stroke="#FFFFFF" strokeOpacity=".15" strokeDasharray="3 5"/>)}
        {style==="line" && <polyline points={polyline} fill="none" stroke="#0B5ED7" strokeWidth="3"/>}
        {values.map((n,i)=>{
          const x=52+i*75,y=155-n/max*110;
          return <g key={i}>
            {style==="bars" ? <rect x={x-15} y={y} width="30" height={155-y} rx="4" fill={i===3?"#7B61C9":"#0B5ED7"}/> : <circle cx={x} cy={y} r="5" fill={i===3?"#7B61C9":"#0B5ED7"}/>}
            <text x={x} y={y-8} fill="#FFFFFF" fontSize="11" textAnchor="middle">{n}</text>
            <text x={x} y="175" fill="#FFFFFF" fontSize="11" textAnchor="middle">{sessions[i].week}</text>
          </g>;
        })}
        {prescribed && <line x1="30" x2="350" y1={155-values[0]/max*110} y2={155-25/max*110} stroke="#FFFFFF" strokeWidth="1.5" strokeDasharray="6 4"/>}
      </svg>
      {prescribed && <p className="text-xs text-slate-300">Linha tracejada: referência ilustrativa do primeiro registro: {values[0]} {definitions[metric].unit}; não representa uma prescrição real.</p>}
    </div>}
    {showTable && <div className="mt-6 overflow-x-auto">
      <table className="w-full text-left text-sm"><caption className="mb-3 text-left font-semibold">Comparativo por semana — {definitions[metric].label}</caption>
        <thead><tr className="border-b border-white/25"><th scope="col" className="p-2">Período</th><th scope="col" className="p-2">Fase</th>{showAbsolute&&<th scope="col" className="p-2">Valor</th>}{showPercentage&&<th scope="col" className="p-2">Desde S1</th>}</tr></thead>
        <tbody>{sessions.map((s,i)=><tr key={s.week} className="border-b border-white/10"><th scope="row" className="p-2">{s.week}</th><td className="p-2">{s.phase}</td>{showAbsolute&&<td className="p-2">{renderNumber(values[i],definitions[metric].unit)}</td>}{showPercentage&&<td className="p-2">{i===0?"Referência":renderNumber(compareSessions(sessions[0],s,metric).comparison?.percentage??null,"%")}</td>}</tr>)}</tbody>
      </table>
    </div>}
    {(!showTable&&!showChart)&&<p className="mt-5 text-sm text-slate-300">Tabela e gráfico ocultos nesta prévia. Os dados fictícios permanecem disponíveis.</p>}
    <p className="mt-5 rounded-lg border border-white/20 p-3 text-sm" role="status">{describeChange(last,"recovery")} {comparison && showAbsolute && `Diferença S1–S4: ${renderNumber(comparison.absolute,definitions[metric].unit)}.`} {comparison && showPercentage && `Variação: ${renderNumber(comparison.percentage,"%")}.`}</p>
    <p className="mt-3 text-xs text-slate-300">Perfil simulado: {view==="student"?"aluno":"profissional"}. A mesma amostra fictícia aparece nos dois perfis; não há acesso a dados de terceiros.</p>
  </section>;
}
