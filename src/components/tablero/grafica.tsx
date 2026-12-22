"use client";

import { Area, CartesianGrid, ComposedChart, Line, ReferenceArea, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatoCorto, formatoEntero, formatoPct } from "@/lib/formato";
import type { Tablero } from "@/lib/metricas";
import { MINUTOS_DIA, MINUTO_MS, aFecha, aHora, fechaCorta } from "@/lib/tiempo";

type Props = { serie: Tablero["serie"]; caidas: Tablero["caidas"]; unSoloDia: boolean };
type Punto = Props["serie"]["puntos"][number];

const HORA_MS = 60 * MINUTO_MS;
const DIA_MS = MINUTOS_DIA * MINUTO_MS;

function marcas(puntos: Punto[]) {
  const [inicio, fin] = [puntos[0].t, puntos.at(-1)!.t];
  const paso = [HORA_MS / 4, HORA_MS / 2, HORA_MS, 2 * HORA_MS, 4 * HORA_MS, DIA_MS].find((p) => (fin - inicio) / p <= 11) ?? DIA_MS;
  const lista: number[] = [];
  for (let t = Math.ceil(inicio / paso) * paso; t <= fin; t += paso) lista.push(t);
  return lista;
}

export function Grafica({ serie, caidas, unSoloDia }: Props) {
  const etiquetaX = (t: number) => (unSoloDia ? aHora(t) : t % DIA_MS === 0 ? fechaCorta(aFecha(t)).slice(4) : aHora(t));
  return (
    <figure className="mt-7">
      <figcaption className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muted-foreground">
        <span className="mr-auto text-base font-bold text-foreground">Tiendas visibles</span>
        <span className="flex items-center gap-2"><i aria-hidden className="h-0.5 w-5 bg-brand" />Real</span>
        <span className="flex items-center gap-2"><i aria-hidden className="w-5 border-t-2 border-dashed border-[#6b7280]" />Habitual a esa hora</span>
        {caidas.length > 0 && <span className="flex items-center gap-2"><i aria-hidden className="h-3.5 w-5 rounded-sm bg-destructive/20" />Caída</span>}
      </figcaption>
      <div className="h-[300px] sm:h-[340px]">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={serie.puntos} margin={{ top: 8, right: 8, bottom: 0, left: 0 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="#ececef" />
            {caidas.map((c) => (
              <ReferenceArea
                key={c.id}
                x1={Date.parse(`${c.fecha}T${c.inicio}:00Z`)}
                x2={Date.parse(`${c.fecha}T${c.fin}:00Z`)}
                fill="var(--destructive)"
                fillOpacity={0.16}
                ifOverflow="hidden"
              />
            ))}
            <XAxis dataKey="t" type="number" scale="time" domain={["dataMin", "dataMax"]} ticks={marcas(serie.puntos)} tickFormatter={etiquetaX} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} minTickGap={14} tickMargin={8} />
            <YAxis tickFormatter={(v: number) => (v >= 1e6 ? `${(v / 1e6).toLocaleString("es-CO")} M` : formatoCorto(v))} tickLine={false} axisLine={false} width={48} tick={{ fontSize: 12, fill: "var(--muted-foreground)" }} />
            <Tooltip content={<Globo />} cursor={{ stroke: "#6b7280", strokeWidth: 1 }} />
            <Area dataKey="real" type="linear" stroke="var(--brand)" strokeWidth={2} fill="var(--brand)" fillOpacity={0.08} activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
            <Line dataKey="habitual" type="linear" stroke="#6b7280" strokeWidth={1.75} strokeDasharray="4 4" dot={false} activeDot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Cada punto promedia {serie.minutosPorPunto === 1 ? "1 minuto" : `${serie.minutosPorPunto} minutos`}. Lo habitual es la mediana de ese minuto en los otros días. Donde la línea se corta no hay lecturas.
      </p>
    </figure>
  );
}

function Globo({ active, payload }: { active?: boolean; payload?: readonly { payload: Punto }[] }) {
  const p = payload?.[0]?.payload;
  if (!active || !p || p.real === null) return null;
  const desvio = p.habitual ? (p.real / p.habitual - 1) * 100 : null;
  const comparable = desvio !== null && new Date(p.t).getUTCHours() >= 9;
  return (
    <div className="rounded-xl border bg-popover px-3 py-2 text-sm shadow-md">
      <p className="font-bold">{fechaCorta(aFecha(p.t))}, {aHora(p.t)}</p>
      <p>{formatoEntero(p.real)} visibles</p>
      {p.habitual !== null && <p className="text-muted-foreground">{formatoEntero(p.habitual)} habituales</p>}
      {comparable && <p className="font-medium">{formatoPct(desvio)} por {desvio < 0 ? "debajo" : "encima"}</p>}
    </div>
  );
}
