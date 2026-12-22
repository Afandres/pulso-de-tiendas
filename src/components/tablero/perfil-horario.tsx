"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatoCorto, formatoEntero } from "@/lib/formato";
import type { Tablero } from "@/lib/metricas";

type Hora = Tablero["perfilHorario"][number];
const EJE = { tickLine: false, axisLine: false, tick: { fontSize: 12, fill: "var(--muted-foreground)" } } as const;

export function PerfilHorario({ horas }: { horas: Hora[] }) {
  if (!horas.length) return null;
  const mayor = horas.reduce((a, b) => (b.promedio > a.promedio ? b : a));
  return (
    <section aria-labelledby="titulo-perfil" className="rounded-2xl border bg-card p-4 sm:p-6">
      <h2 id="titulo-perfil" className="text-xl font-bold tracking-tight">Promedio por hora del día</h2>
      <p className="mt-1 text-muted-foreground">
        {horas.length > 1 && `La hora con más tiendas visibles es la de las ${mayor.hora}:00, con ${formatoCorto(mayor.promedio)}. `}
        Las horas sin barra no tienen lecturas.
      </p>
      <div className="mt-5 h-[230px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={horas} margin={{ top: 4, right: 8, bottom: 0, left: 0 }} accessibilityLayer>
            <CartesianGrid vertical={false} stroke="#ececef" />
            <XAxis dataKey="hora" type="number" domain={[horas[0].hora - 0.5, horas.at(-1)!.hora + 0.5]} ticks={horas.map((h) => h.hora)} interval="preserveStartEnd" tickMargin={8} {...EJE} />
            <YAxis tickFormatter={(v: number) => (v >= 1e6 ? `${(v / 1e6).toLocaleString("es-CO")} M` : formatoCorto(v))} width={48} {...EJE} />
            <Tooltip content={<Globo />} cursor={{ fill: "var(--muted)" }} />
            <Bar dataKey="promedio" fill="var(--brand)" radius={[4, 4, 0, 0]} maxBarSize={30} isAnimationActive={false} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

function Globo({ active, payload }: { active?: boolean; payload?: readonly { payload: Hora }[] }) {
  const h = payload?.[0]?.payload;
  if (!active || !h) return null;
  return (
    <div className="rounded-xl border bg-popover px-3 py-2 text-sm shadow-md">
      <p className="font-bold">{h.hora}:00 a {h.hora}:59</p>
      <p>{formatoEntero(h.promedio)} visibles en promedio</p>
    </div>
  );
}
