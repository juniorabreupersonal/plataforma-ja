import Link from "next/link";
import { TrainingEvolutionPreview } from "@/components/demonstracao/training-evolution";
import { DemoFrame } from "@/components/demonstracao/dashboard";

export default function EvolucaoDemo() {
  return <DemoFrame><main id="conteudo-demonstracao" className="mx-auto max-w-5xl px-5 py-12 sm:px-8">
    <Link href="/demonstracao" className="mb-6 inline-block underline underline-offset-4">Voltar às demonstrações</Link>
    <h1 className="mb-4 text-3xl font-semibold">Monitoramento e Evolução do Treinamento</h1>
    <p className="mb-8 max-w-3xl text-sm leading-7">Prévia experimental com dados inteiramente fictícios. Não existe prescrição, aluno, relatório clínico ou acompanhamento real nesta tela. Nenhuma informação é enviada ao Supabase.</p>
    <TrainingEvolutionPreview />
  </main></DemoFrame>;
}
