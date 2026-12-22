import { RotateCcw, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FILTRO_COMPLETO, PRIMER_DIA, ULTIMO_DIA, type Filtro } from "@/lib/filtro";
import { MINUTOS_DIA, MINUTO_MS, aFecha, deFecha, fechaCorta } from "@/lib/tiempo";

const DIAS = Array.from(
  { length: (deFecha(ULTIMO_DIA) - deFecha(PRIMER_DIA)) / (MINUTOS_DIA * MINUTO_MS) + 1 },
  (_, i) => aFecha(deFecha(PRIMER_DIA) + i * MINUTOS_DIA * MINUTO_MS),
);
const HORAS = Array.from({ length: 25 }, (_, h) => h);
const hora = (h: number) => `${String(h).padStart(2, "0")}:00`;

type Props = { filtro: Filtro; alCambiar: (f: Filtro) => void; alResumir: () => void };

export function Filtros({ filtro, alCambiar, alResumir }: Props) {
  const completo = Object.entries(FILTRO_COMPLETO).every(([k, v]) => filtro[k as keyof Filtro] === v);
  return (
    <div role="group" aria-label="Filtros" className="grid grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
      <Campo etiqueta="Desde" valor={filtro.desde} alCambiar={(v) => alCambiar({ ...filtro, desde: v, hasta: v > filtro.hasta ? v : filtro.hasta })}>
        {DIAS.map((d) => <option key={d} value={d}>{fechaCorta(d)}</option>)}
      </Campo>
      <Campo etiqueta="Hasta" valor={filtro.hasta} alCambiar={(v) => alCambiar({ ...filtro, hasta: v, desde: v < filtro.desde ? v : filtro.desde })}>
        {DIAS.map((d) => <option key={d} value={d}>{fechaCorta(d)}</option>)}
      </Campo>
      <Campo etiqueta="Hora inicial" valor={String(filtro.horaInicio)} alCambiar={(v) => alCambiar({ ...filtro, horaInicio: Number(v), horaFin: Math.max(filtro.horaFin, Number(v) + 1) })}>
        {HORAS.slice(0, 24).map((h) => <option key={h} value={h}>{hora(h)}</option>)}
      </Campo>
      <Campo etiqueta="Hora final" valor={String(filtro.horaFin)} alCambiar={(v) => alCambiar({ ...filtro, horaFin: Number(v), horaInicio: Math.min(filtro.horaInicio, Number(v) - 1) })}>
        {HORAS.slice(1).map((h) => <option key={h} value={h}>{hora(h)}</option>)}
      </Campo>
      {!completo && (
        <Button variant="ghost" className="col-span-2 h-11 sm:col-span-1" onClick={() => alCambiar(FILTRO_COMPLETO)}>
          <RotateCcw aria-hidden /> Ver todo el periodo
        </Button>
      )}
      <Button className="col-span-2 h-11 rounded-xl px-3 text-base font-semibold sm:ml-auto" onClick={alResumir}>
        <Sparkles aria-hidden /> Resumir con IA
      </Button>
    </div>
  );
}

function Campo({ etiqueta, valor, alCambiar, children }: { etiqueta: string; valor: string; alCambiar: (v: string) => void; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium text-muted-foreground">
      {etiqueta}
      <select
        value={valor}
        onChange={(e) => alCambiar(e.target.value)}
        className="mt-1 block h-11 w-full min-w-32 rounded-xl border border-input bg-background px-3 text-base font-semibold text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/40"
      >
        {children}
      </select>
    </label>
  );
}
