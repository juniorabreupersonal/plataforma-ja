import {Suspense} from "react";
import {JourneyPage} from "@/components/journey/page";
export default function Page(){return <Suspense fallback={<p>Verificando acesso à jornada…</p>}><JourneyPage role="professional"/></Suspense>}
