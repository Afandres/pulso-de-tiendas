"use client";

import { Activity, CalendarX2, MessageCircle, RotateCw, WifiOff } from "lucide-react";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { FILTRO_COMPLETO, type Filtro } from "@/lib/filtro";
import type { Tablero } from "@/lib/metricas";
import { fechaCorta, fechaLarga } from "@/lib/tiempo";
import { AvisoCaidas } from "./aviso-caidas";
import { Chat, type PreguntaExterna } from "./chat";
import { Detalle } from "./detalle";
import { Filtros } from "./filtros";
import { Indicadores } from "./indicadores";
import { MapaCalor } from "./mapa-calor";

const Grafica = dynamic(() => import("./grafica").then((m) => m.Grafica), {
  ssr: false,
  loading: () => <Skeleton className="h-[300px] w-full rounded-xl" />,
});
const PerfilHorario = dynamic(() => import("./perfil-horario").then((m) => m.PerfilHorario), {
  ssr: false,
  loading: () => <Skeleton className="h-[340px] w-full rounded-2xl" />,
});

function periodo({ desde, hasta, horaInicio, horaFin }: Filtro): string {
  const fechas =
    desde === hasta ? `${fechaLarga(desde)} de 2026` : `Del ${Number(desde.slice(8))} al ${Number(hasta.slice(8))} de febrero de 2026`;
  return horaInicio === 0 && horaFin === 24 ? fechas : `${fechas}, de ${horaInicio}:00 a ${horaFin}:00`;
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
  const unSoloDia = tablero.filtro.desde === tablero.filtro.hasta;
  const verDia = (fecha: string) => aplicarYMostrar({ ...FILTRO_COMPLETO, desde: fecha, hasta: fecha });

  return (
    <div className="mx-auto w-full max-w-[1480px] lg:grid lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-5 lg:p-5">
      <main className="min-w-0 pb-24 lg:pb-0">
        <header className="bg-brand px-5 pt-5 pb-24 text-white lg:rounded-2xl lg:px-8 lg:pt-6">
          <p className="flex items-center gap-2 text-xl font-bold">
            <Activity aria-hidden className="size-6" strokeWidth={2.5} />
            Pulso de tiendas
          </p>
          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <h1 className="text-[1.7rem] leading-tight font-extrabold tracking-tight sm:text-4xl">Disponibilidad de tiendas</h1>
            <p aria-live="polite" className="text-xl font-bold first-letter:uppercase">{periodo(tablero.filtro)}</p>
          </div>
        </header>

        <div className="-mt-18 space-y-5 px-3 sm:px-5 lg:px-5">
          <section ref={seccionGrafica} aria-label="Disponibilidad en el tiempo" aria-busy={cargando} className="scroll-mt-4 rounded-2xl bg-card p-4 shadow-[0_12px_32px_-16px_rgba(120,30,8,0.35)] sm:p-6">
            <Filtros filtro={filtro} alCambiar={aplicar} alResumir={() => preguntar(`Resume lo más importante de este periodo: ${periodo(filtro)}`)} />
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
                <Indicadores resumen={tablero.resumen} peorCaida={tablero.caidas[0]} />
                <AvisoCaidas caidas={tablero.caidas} unSoloDia={unSoloDia} alVer={verDia} />
                <Grafica serie={tablero.serie} caidas={tablero.caidas} unSoloDia={unSoloDia} />
              </>
            )}
          </section>

          {estado !== "error" && !vacio && (
            <div className={cargando ? "pointer-events-none space-y-5 opacity-50" : "space-y-5"}>
              <PerfilHorario horas={tablero.perfilHorario} />
              <MapaCalor
                dias={tablero.mapaCalor}
                alElegir={(fecha, hora) =>
                  aplicarYMostrar({ desde: fecha, hasta: fecha, horaInicio: Math.max(0, hora - 1), horaFin: Math.min(24, hora + 2) })
                }
              />
              <Detalle
                caidas={tablero.caidas}
                dias={tablero.dias}
                alVer={verDia}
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
