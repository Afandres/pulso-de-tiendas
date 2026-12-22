"use client";

import { ArrowUp, Check, Eraser, LineChart, ShieldCheck, TriangleAlert, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { Mensaje, RespuestaChat } from "@/lib/ai";
import type { Filtro } from "@/lib/filtro";
import { fechaCorta } from "@/lib/tiempo";

export type PreguntaExterna = { texto: string; id: number };
type Entrada = Mensaje & { detalle?: RespuestaChat; error?: boolean };
type Evento = { tipo: "paso"; etiqueta: string } | ({ tipo: "respuesta" } & RespuestaChat);

const INICIALES = [
  "¿Cuándo fue la peor caída y qué tan grave fue?",
  "¿Cómo se compara el lunes 2 con el lunes 9?",
  "¿A qué hora hay más tiendas entre semana?",
  "¿Qué tan completos están los datos?",
];
const HISTORIAL_MAX = 9;
const CARACTERES_MAX = 500;

type Props = {
  filtro: Filtro;
  abierto: boolean;
  alCerrar: () => void;
  alAplicarFiltro: (f: Filtro) => void;
  pregunta: PreguntaExterna | null;
};

const describir = (f: Filtro) => {
  const fechas = f.desde === f.hasta ? fechaCorta(f.desde) : `${fechaCorta(f.desde)} a ${fechaCorta(f.hasta)}`;
  return f.horaInicio === 0 && f.horaFin === 24 ? fechas : `${fechas}, ${f.horaInicio}:00 a ${f.horaFin}:00`;
};

async function* leerEventos(cuerpo: ReadableStream<Uint8Array>): AsyncGenerator<Evento> {
  const lector = cuerpo.getReader();
  const decodificador = new TextDecoder();
  let resto = "";
  for (;;) {
    const { value, done } = await lector.read();
    const lineas = (resto + decodificador.decode(value, { stream: !done })).split("\n");
    resto = lineas.pop() ?? "";
    for (const linea of lineas) if (linea) yield JSON.parse(linea);
    if (done) return;
  }
}

export function Chat({ filtro, abierto, alCerrar, alAplicarFiltro, pregunta }: Props) {
  const [entradas, setEntradas] = useState<Entrada[]>([]);
  const [pasos, setPasos] = useState<string[]>([]);
  const [pensando, setPensando] = useState(false);
  const [texto, setTexto] = useState("");
  const campo = useRef<HTMLTextAreaElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const ultimaExterna = useRef(0);

  const enviar = useCallback(
    async (contenido: string) => {
      const limpio = contenido.trim();
      if (!limpio || pensando) return;
      const historial: Entrada[] = [...entradas, { rol: "usuario", texto: limpio }];
      setEntradas(historial);
      setTexto("");
      setPasos([]);
      setPensando(true);
      const agregar = (e: Entrada) => setEntradas((previas) => [...previas, e]);
      try {
        const mensajes = historial.filter((m) => !m.error).slice(-HISTORIAL_MAX).map(({ rol, texto: t }) => ({ rol, texto: t }));
        const r = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mensajes, filtro }),
        });
        if (!r.ok || !r.body) {
          const { error } = await r.json().catch(() => ({ error: null }));
          throw new Error(r.status === 429 && error ? error : "No se pudo responder. Vuelve a enviar la pregunta.");
        }
        let respondio = false;
        for await (const evento of leerEventos(r.body)) {
          if (evento.tipo === "paso") setPasos((p) => [...p, evento.etiqueta]);
          else {
            respondio = true;
            agregar({ rol: "asistente", texto: evento.respuesta, detalle: evento });
          }
        }
        if (!respondio) throw new Error("La respuesta se cortó. Vuelve a enviar la pregunta.");
      } catch (e) {
        const mensaje = e instanceof Error && !(e instanceof TypeError) ? e.message : "Sin conexión. Revisa tu red y vuelve a enviar la pregunta.";
        agregar({ rol: "asistente", texto: mensaje, error: true });
      } finally {
        setPensando(false);
      }
    },
    [entradas, filtro, pensando],
  );

  useEffect(() => {
    if (!pregunta || pregunta.id === ultimaExterna.current) return;
    ultimaExterna.current = pregunta.id;
    void enviar(pregunta.texto);
  }, [pregunta, enviar]);

  useEffect(() => {
    lista.current?.scrollTo({ top: lista.current.scrollHeight, behavior: "smooth" });
  }, [entradas, pasos, pensando]);

  useEffect(() => {
    if (!abierto) return;
    campo.current?.focus({ preventScroll: true });
    const alTeclear = (e: KeyboardEvent) => e.key === "Escape" && alCerrar();
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [abierto, alCerrar]);

  const ultima = entradas.at(-1)?.detalle;

  return (
    <aside
      aria-label="Asistente de datos"
      className={`${abierto ? "flex" : "hidden"} fixed inset-0 z-40 flex-col bg-card lg:sticky lg:inset-auto lg:top-5 lg:z-auto lg:flex lg:h-[calc(100dvh-2.5rem)] lg:overflow-hidden lg:rounded-2xl lg:border`}
    >
      <div className="flex items-center gap-2 border-b px-5 py-4">
        <div className="mr-auto min-w-0">
          <h2 className="text-lg font-bold">Pregunta por los datos</h2>
          <p className="truncate text-sm text-muted-foreground">Viendo {describir(filtro)}</p>
        </div>
        {entradas.length > 0 && (
          <Button variant="ghost" size="icon" className="size-11" aria-label="Borrar conversación" disabled={pensando} onClick={() => setEntradas([])}>
            <Eraser aria-hidden />
          </Button>
        )}
        <Button variant="ghost" size="icon" className="size-11 lg:hidden" aria-label="Cerrar asistente" onClick={alCerrar}>
          <X aria-hidden />
        </Button>
      </div>

      <div ref={lista} role="log" aria-live="polite" className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
        {entradas.length === 0 && (
          <div>
            <p className="text-base">Consulta caídas, picos, horarios o comparaciones entre días. Las cifras salen del mismo cálculo que ves en el dashboard.</p>
            <Sugerencias preguntas={INICIALES} alElegir={enviar} />
          </div>
        )}
        {entradas.map((e, i) =>
          e.rol === "usuario" ? (
            <p key={i} className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-base text-primary-foreground">{e.texto}</p>
          ) : e.error ? (
            <p key={i} role="alert" className="flex gap-2 text-base text-destructive"><TriangleAlert aria-hidden className="mt-1 size-4 shrink-0" />{e.texto}</p>
          ) : (
            <Respuesta key={i} entrada={e} filtro={filtro} alAplicarFiltro={(f) => { alAplicarFiltro(f); alCerrar(); }} />
          ),
        )}
        {pensando && (
          <div role="status" className="space-y-1.5 text-sm text-muted-foreground">
            {pasos.map((p, i) => <p key={i} className="flex items-center gap-2"><Check aria-hidden className="size-4 text-success" />{p}</p>)}
            <p className="animate-pulse motion-reduce:animate-none">{pasos.length ? "Redactando la respuesta…" : "Buscando en los datos…"}</p>
          </div>
        )}
        {!pensando && ultima && ultima.preguntasSugeridas.length > 0 && <Sugerencias preguntas={ultima.preguntasSugeridas} alElegir={enviar} />}
      </div>

      <form className="border-t p-4" onSubmit={(e) => { e.preventDefault(); void enviar(texto); }}>
        <div className="flex items-end gap-2 rounded-2xl border border-input p-1.5 focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30">
          <textarea
            ref={campo}
            value={texto}
            rows={1}
            maxLength={CARACTERES_MAX}
            aria-label="Escribe tu pregunta"
            placeholder="¿Qué pasó el martes 10?"
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void enviar(texto);
              }
            }}
            className="field-sizing-content max-h-32 min-h-11 flex-1 resize-none bg-transparent px-3 py-2.5 text-base outline-none placeholder:text-muted-foreground"
          />
          <Button type="submit" size="icon" className="size-11 rounded-xl" aria-label="Enviar pregunta" disabled={pensando || !texto.trim()}>
            <ArrowUp aria-hidden />
          </Button>
        </div>
      </form>
    </aside>
  );
}

function Sugerencias({ preguntas, alElegir }: { preguntas: string[]; alElegir: (p: string) => void }) {
  return (
    <ul className="mt-4 space-y-2">
      {preguntas.map((p) => (
        <li key={p}>
          <button type="button" onClick={() => alElegir(p)} className="w-full cursor-pointer rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition-colors hover:border-primary hover:text-primary">
            {p}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Respuesta({ entrada, filtro, alAplicarFiltro }: { entrada: Entrada; filtro: Filtro; alAplicarFiltro: (f: Filtro) => void }) {
  const d = entrada.detalle!;
  const { medicion: m } = d;
  return (
    <div className="space-y-2.5">
      <p className="text-base leading-relaxed whitespace-pre-line">{entrada.texto}</p>
      {d.filtroSugerido && describir(d.filtroSugerido) !== describir(filtro) && (
        <Button variant="outline" className="h-10" onClick={() => alAplicarFiltro(d.filtroSugerido!)}>
          <LineChart aria-hidden /> Ver {describir(d.filtroSugerido)}
        </Button>
      )}
      <details className="text-sm text-muted-foreground">
        <summary className="flex w-fit cursor-pointer items-center gap-1.5 rounded font-medium hover:text-foreground">
          <ShieldCheck aria-hidden className="size-4 text-success" />
          {d.origen === "ia" ? "Cómo obtuve esta respuesta" : "Respuesta sin IA, calculada con reglas"}
        </summary>
        <div className="mt-2 space-y-2 rounded-xl bg-muted p-3">
          {d.pasos.length === 0 && <p>{d.origen === "ia" ? "Usé el resumen del periodo que ya calcula el dashboard." : "No hizo falta consultar los datos."}</p>}
          {d.pasos.map((p, i) => (
            <div key={i}>
              <p className="font-medium text-foreground">{p.etiqueta}</p>
              <pre className="mt-1 max-h-40 overflow-auto font-mono text-xs whitespace-pre-wrap">{JSON.stringify(p.argumentos)}{"\n"}{JSON.stringify(p.resultado, null, 1)}</pre>
            </div>
          ))}
          <p>
            {m.modelo
              ? `${m.modelo}: ${m.llamadas} ${m.llamadas === 1 ? "llamada" : "llamadas"}, ${m.tokens.toLocaleString("es-CO")} tokens, ${(m.ms / 1000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} s. Cifras contrastadas con los datos.`
              : "El modelo no estaba disponible, así que respondió el motor de reglas."}
          </p>
        </div>
      </details>
    </div>
  );
}
