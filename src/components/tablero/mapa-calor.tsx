import { Fragment } from "react";
import { formatoEntero, formatoPctSigno } from "@/lib/formato";
import type { Tablero } from "@/lib/metricas";
import { fechaCorta } from "@/lib/tiempo";

const NEUTRO = [238, 238, 240];
const BAJO = [185, 28, 12];
const ALTO = [30, 90, 168];

/** Escala divergente: rojo por debajo de lo habitual, gris igual y azul por encima. */
function color(desvio: number) {
  const fuerza = Math.min(1, Math.abs(desvio) / (desvio < 0 ? 50 : 40));
  const destino = desvio < 0 ? BAJO : ALTO;
  return { fondo: `rgb(${NEUTRO.map((c, i) => Math.round(c + (destino[i] - c) * fuerza)).join(" ")})`, texto: fuerza > 0.62 ? "#fff" : "#1f1f23" };
}

export function MapaCalor({ dias, alElegir }: { dias: Tablero["mapaCalor"]; alElegir: (fecha: string, hora: number) => void }) {
  const horas = dias[0]?.horas.map((h) => h.hora) ?? [];
  if (!horas.length) return null;
  return (
    <section aria-labelledby="titulo-mapa" className="rounded-2xl border bg-card p-4 sm:p-6">
      <h2 id="titulo-mapa" className="text-xl font-bold tracking-tight">Cada hora frente a lo habitual</h2>
      <p className="mt-1 text-muted-foreground">Elige una celda para acercarte a ese momento en la gráfica.</p>
      <div className="mt-5 overflow-x-auto pb-1">
        <div className="grid min-w-[620px] gap-0.5 p-1" style={{ gridTemplateColumns: `5.5rem repeat(${horas.length}, minmax(0, 1fr))` }}>
          <span />
          {horas.map((h) => <span key={h} className="pb-1 text-center text-xs text-muted-foreground">{h}</span>)}
          {dias.map((d) => (
            <Fragment key={d.fecha}>
              <span className="flex items-center text-sm font-medium whitespace-nowrap">{fechaCorta(d.fecha)}</span>
              {d.horas.map((h) => {
                if (h.desviacionPct === null) {
                  return <span key={h.hora} title="Sin lecturas" className="h-8 rounded-md border border-dashed" />;
                }
                const { fondo, texto } = color(h.desviacionPct);
                const detalle = `${fechaCorta(d.fecha)}, ${h.hora}:00: ${formatoEntero(h.promedio)} tiendas visibles, ${formatoPctSigno(h.desviacionPct)} frente a lo habitual`;
                return (
                  <button
                    key={h.hora}
                    type="button"
                    title={detalle}
                    aria-label={detalle}
                    onClick={() => alElegir(d.fecha, h.hora)}
                    style={{ backgroundColor: fondo, color: texto }}
                    className="h-8 cursor-pointer rounded-md text-xs font-semibold tabular-nums outline-offset-2 hover:outline-2 hover:outline-foreground focus-visible:outline-2 focus-visible:outline-foreground"
                  >
                    {Math.abs(h.desviacionPct) >= 25 ? Math.round(h.desviacionPct) : ""}
                  </button>
                );
              })}
            </Fragment>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground">
        <span className="flex items-center gap-2">
          50 % menos
          <i aria-hidden className="h-3 w-36 rounded-full" style={{ background: `linear-gradient(90deg, rgb(${BAJO}), rgb(${NEUTRO}), rgb(${ALTO}))` }} />
          40 % más
        </span>
        <span className="flex items-center gap-2"><i aria-hidden className="size-4 rounded border border-dashed" />Sin lecturas</span>
      </div>
    </section>
  );
}
