import { TrendingDown, TrendingUp } from "lucide-react";
import { formatoCorto, formatoEntero, formatoPct, formatoPctSigno } from "@/lib/formato";
import type { Tablero } from "@/lib/metricas";
import { fechaCorta } from "@/lib/tiempo";

export function Indicadores({ resumen: r }: { resumen: Tablero["resumen"] }) {
  const baja = (r.desviacionPct ?? 0) < 0;
  const Icono = baja ? TrendingDown : TrendingUp;
  return (
    <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-5 xl:grid-cols-4">
      <Dato nombre="Promedio de tiendas visibles" valor={formatoCorto(r.promedio)} nota={formatoEntero(r.promedio)} />
      <Dato
        nombre="Pico"
        valor={formatoCorto(r.maximo?.valor ?? null)}
        nota={r.maximo ? `${fechaCorta(r.maximo.momento.slice(0, 10))}, ${r.maximo.momento.slice(11)}` : ""}
      />
      <Dato
        nombre="Frente a lo habitual"
        valor={formatoPctSigno(r.desviacionPct)}
        nota={r.desviacionPct === null ? "Se compara desde las 08:30" : baja ? "Por debajo" : "Igual o por encima"}
        icono={r.desviacionPct !== null && <Icono aria-hidden className={baja ? "size-5 text-destructive" : "size-5 text-success"} />}
      />
      <Dato nombre="Tiempo con lecturas" valor={formatoPct(r.coberturaPct)} nota="El resto son huecos del monitoreo" />
    </dl>
  );
}

function Dato({ nombre, valor, nota, icono }: { nombre: string; valor: string; nota: string; icono?: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{nombre}</dt>
      <dd className="mt-0.5 flex items-center gap-1.5 text-2xl font-extrabold tracking-tight sm:text-3xl">
        {valor}
        {icono}
      </dd>
      <dd className="text-sm text-muted-foreground">{nota}</dd>
    </div>
  );
}
