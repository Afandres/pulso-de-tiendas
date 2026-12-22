"use client";

import { Activity, CalendarX2, MessageCircle, RotateCw, WifiOff } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FILTRO_COMPLETO, type Filtro } from "@/lib/filtro";
import { formatoPct } from "@/lib/formato";
import type { Tablero } from "@/lib/metricas";
import { fechaCorta, fechaLarga } from "@/lib/tiempo";
import { Chat, type PreguntaExterna } from "./chat";
import { Detalle } from "./detalle";
import { Filtros } from "./filtros";
import { Indicadores } from "./indicadores";
import { MapaCalor } from "./mapa-calor";

const Grafica = dynamic(() => import("./grafica").then((m) => m.Grafica), {
  ssr: false,
  loading: () => <Skeleton className="h-[300px] w-full rounded-xl" />,
});

function titular({ resumen, caidas, filtro }: Tablero): string {
  if (resumen.promedio === null) return "No hay lecturas en este periodo";
  if (caidas.length) {
    const c = caidas[0];
    return `El ${fechaLarga(c.fecha)} las tiendas visibles estuvieron hasta ${formatoPct(c.peorDesviacionPct)} por debajo de lo habitual`;
  }
  const periodo =
    filtro.desde === filtro.hasta ? `El ${fechaLarga(filtro.desde)}` : "En este periodo";
  return `${periodo} no hubo caídas fuertes de tiendas visibles`;
}

export function Panel({ inicial }: { inicial: Tablero }) {
  const [filtro, setFiltro] = useState<Filtro>(inicial.filtro);
  const [tablero, setTablero] = useState(inicial);
  const [estado, setEstado] = useState<"listo" | "cargando" | "error">("listo");
  const [chatAbierto, setChatAbierto] = useState(false);
  const [pregunta, setPregunta] = useState<PreguntaExterna | null>(null);
  const peticion = useRef<AbortController | null>(null);
  const seccionGrafica = useRef<HTMLElement>(null);

  const aplicar = useCallback(async (nuevo: Filtro) => {
    peticion.current?.abort();
    const control = new AbortController();
    peticion.current = control;
    setFiltro(nuevo);
    setEstado("cargando");
    try {
      const consulta = new URLSearchParams(Object.entries(nuevo).map(([k, v]) => [k, String(v)]));
      const r = await fetch(`/api/datos?${consulta}`, { signal: control.signal });
      if (!r.ok) throw new Error(String(r.status));
      setTablero(await r.json());
      setEstado("listo");
    } catch {
      if (!control.signal.aborted) setEstado("error");
    }
  }, []);

  const aplicarYMostrar = useCallback(
    (nuevo: Filtro) => {
      void aplicar(nuevo);
      const reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      seccionGrafica.current?.scrollIntoView({ behavior: reducido ? "auto" : "smooth", block: "start" });
    },
    [aplicar],
  );

  useEffect(() => () => peticion.current?.abort(), []);

  const preguntar = (texto: string) => {
    setPregunta({ texto, id: Date.now() });
    setChatAbierto(true);
  };

  const cargando = estado === "cargando";
  const vacio = tablero.resumen.promedio === null;

  return (
    <div className="mx-auto w-full max-w-[1480px] lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-5 lg:p-5">
      <main className="min-w-0 pb-24 lg:pb-0">
        <header className="bg-brand px-5 pt-5 pb-28 text-white lg:rounded-2xl lg:px-8 lg:pt-6">
          <p className="flex items-center gap-2 text-xl font-bold">
            <Activity aria-hidden className="size-6" strokeWidth={2.5} />
            Pulso de tiendas
          </p>
          <h1 aria-live="polite" className="mt-8 max-w-[24ch] text-3xl leading-[1.12] font-extrabold tracking-tight text-balance sm:max-w-[30ch] sm:text-4xl xl:text-5xl">
            {titular(tablero)}
          </h1>
        </header>

        <div className="-mt-20 space-y-5 px-3 sm:px-5 lg:px-5">
          <section ref={seccionGrafica} aria-label="Disponibilidad en el tiempo" aria-busy={cargando} className="scroll-mt-4 rounded-2xl bg-card p-4 shadow-[0_12px_32px_-16px_rgba(120,30,8,0.35)] sm:p-6">
            <Filtros filtro={filtro} alCambiar={aplicar} />
            {estado === "error" ? (
              <Aviso icono={<WifiOff aria-hidden />} titulo="No se pudieron cargar los datos" texto="Revisa tu conexión y vuelve a intentarlo.">
                <Button onClick={() => aplicar(filtro)}>
                  <RotateCw aria-hidden /> Reintentar
                </Button>
              </Aviso>
            ) : cargando ? (
              <div className="mt-6 space-y-6" role="status" aria-label="Cargando datos">
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-[300px] w-full rounded-xl" />
              </div>
            ) : vacio ? (
              <Aviso
                icono={<CalendarX2 aria-hidden />}
                titulo="Sin lecturas en este horario"
                texto="El monitoreo no registró datos aquí. Suele pasar de madrugada, entre las 00:06 y las 06:11."
              >
                <Button onClick={() => aplicar(FILTRO_COMPLETO)}>Ver todo el periodo</Button>
              </Aviso>
            ) : (
              <>
                <Indicadores resumen={tablero.resumen} />
                <Grafica serie={tablero.serie} caidas={tablero.caidas} unSoloDia={tablero.filtro.desde === tablero.filtro.hasta} />
              </>
            )}
          </section>

          {estado !== "error" && !vacio && (
            <div className={cargando ? "pointer-events-none space-y-5 opacity-50" : "space-y-5"}>
              <MapaCalor
                dias={tablero.mapaCalor}
                alElegir={(fecha, hora) =>
                  aplicarYMostrar({ desde: fecha, hasta: fecha, horaInicio: Math.max(0, hora - 1), horaFin: Math.min(24, hora + 2) })
                }
              />
              <Detalle
                caidas={tablero.caidas}
                dias={tablero.dias}
                alVer={(fecha) => aplicarYMostrar({ ...FILTRO_COMPLETO, desde: fecha, hasta: fecha })}
                alPreguntar={(c) => preguntar(`¿Qué pasó en la caída del ${fechaCorta(c.fecha)} a las ${c.inicio}?`)}
              />
            </div>
          )}
        </div>
      </main>

      <Chat filtro={filtro} abierto={chatAbierto} alCerrar={() => setChatAbierto(false)} alAplicarFiltro={aplicarYMostrar} pregunta={pregunta} />
      {!chatAbierto && (
        <Button onClick={() => setChatAbierto(true)} className="fixed right-4 bottom-4 z-30 h-14 rounded-full px-5 text-base shadow-lg lg:hidden">
          <MessageCircle aria-hidden className="size-5" /> Preguntar
        </Button>
      )}
    </div>
  );
}

function Aviso({ icono, titulo, texto, children }: { icono: React.ReactNode; titulo: string; texto: string; children: React.ReactNode }) {
  return (
    <div role="status" className="flex min-h-[340px] flex-col items-center justify-center gap-3 text-center [&>svg]:size-8 [&>svg]:text-muted-foreground">
      {icono}
      <h2 className="text-lg font-bold">{titulo}</h2>
      <p className="max-w-sm text-muted-foreground">{texto}</p>
      {children}
    </div>
  );
}
