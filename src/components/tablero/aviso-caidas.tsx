import { CircleCheck, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatoPct } from "@/lib/formato";
import type { Caida } from "@/lib/metricas";
import { fechaCorta } from "@/lib/tiempo";

type Props = { caidas: Caida[]; unSoloDia: boolean; alVer: (fecha: string) => void };

export function AvisoCaidas({ caidas, unSoloDia, alVer }: Props) {
  if (!caidas.length) {
    return (
      <p className="mt-6 flex items-center gap-2 rounded-xl bg-muted px-4 py-3">
        <CircleCheck aria-hidden className="size-5 shrink-0 text-success" /> Sin caídas en este periodo.
      </p>
    );
  }
  const mayor = caidas[0];
  const detalle = `${fechaCorta(mayor.fecha)} a las ${mayor.peorMomento}, ${formatoPct(mayor.peorDesviacionPct)} por debajo de lo habitual`;
  return (
    <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-destructive/8 px-4 py-2.5">
      <TriangleAlert aria-hidden className="size-5 shrink-0 text-destructive" />
      <p className="min-w-52 flex-1">
        <strong>{caidas.length === 1 ? "1 caída" : `${caidas.length} caídas`} en este periodo.</strong>{" "}
        {caidas.length === 1 ? `Fue el ${detalle}.` : `La mayor, el ${detalle}.`}
      </p>
      {!unSoloDia && (
        <Button variant="outline" className="h-10" onClick={() => alVer(mayor.fecha)}>Ver ese día</Button>
      )}
    </div>
  );
}
