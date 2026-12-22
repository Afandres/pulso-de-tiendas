import type { Metadata } from "next";
import Image from "next/image";
import capturaCaida from "../../../docs/capturas/caida.png";
import capturaChat from "../../../docs/capturas/chat.png";
import capturaDashboard from "../../../docs/capturas/dashboard.png";
import evaluacion from "../../../evaluacion/resultados.json";
import { Teclado } from "./teclado";

export const metadata: Metadata = { title: "Presentación: Pulso de tiendas" };

const { resumen } = evaluacion;
const mediana = (resumen.medianaMs / 1000).toLocaleString("es-CO", { maximumFractionDigits: 1 });

const HERRAMIENTAS = [
  ["Claude Code", "Copiloto para analizar los datos, programar, probar y desplegar", "Trabaja sobre el repo y ejecuta las pruebas; las decisiones se aprueban antes de construir"],
  ["Gemini 3.5 Flash-Lite", "Modelo del chatbot, dentro del producto", "Fue el único de cinco modelos probados que respondió de forma estable, y tiene capa gratuita"],
  ["Gemini 3.1 Flash-Lite", "Reserva si el primero falla", "Tiene su propia cuota, así que un límite no detiene el chat"],
  ["Skills de diseño y pruebas", "Guías de interfaz, de gráficas y pruebas con Playwright", "Dan criterios verificables en lugar de aceptar el primer resultado"],
];

export default function Presentacion() {
  return (
    <main className="h-dvh snap-y snap-mandatory overflow-y-auto print:h-auto print:overflow-visible">
      <Teclado />
      <Lamina marca>
        <h1 className="max-w-[16ch] text-8xl leading-[1.02] font-extrabold tracking-tight">Pulso de tiendas</h1>
        <p className="mt-8 max-w-[34ch] text-3xl leading-snug font-bold">Un dashboard que muestra cuándo se cayó la disponibilidad y un chatbot que lo explica</p>
        <p className="mt-16 text-2xl font-bold">Andrés Felipe Almario Navarro</p>
      </Lamina>

      <Lamina titulo="Los datos no eran lo que el enunciado describía">
        <div className="grid grid-cols-2 gap-16 text-2xl leading-relaxed">
          <div>
            <h3 className="font-bold">Esperaba</h3>
            <p className="mt-2 text-muted-foreground">Un CSV con cambios online y offline de cada tienda.</p>
          </div>
          <div>
            <h3 className="font-bold">Encontré</h3>
            <p className="mt-2 text-muted-foreground">201 CSV con una sola serie: el total de tiendas visibles cada 10 segundos, del 1 al 11 de febrero.</p>
          </div>
        </div>
        <p className="mt-14 max-w-[46ch] text-3xl leading-snug font-semibold">Entonces la pregunta útil cambia: ¿el total está normal para esta hora o algo se cayó?</p>
      </Lamina>

      <Lamina titulo="El martes 10 llegaron a faltar 7 de cada 10 tiendas habituales">
        <Image src={capturaCaida} alt="Gráfica del 10 de febrero con la caída entre las 15:26 y las 16:38" className="mx-auto h-[52dvh] w-auto print:h-[400px]" />
        <p className="mt-6 text-2xl text-muted-foreground">A las 16:18 había 1,66 millones visibles. Lo habitual a esa hora son 5,62 millones.</p>
      </Lamina>

      <Lamina titulo="Una pantalla: ver el problema y preguntar por él">
        <Image src={capturaDashboard} alt="Dashboard con titular, filtros, indicadores, gráfica y chat" className="mx-auto h-[62dvh] w-auto rounded-xl border print:h-[480px]" />
      </Lamina>

      <Lamina titulo="El dashboard y el chat usan el mismo cálculo">
        <ol className="flex items-stretch gap-3 text-xl">
          {[
            ["201 CSV", "Se unen, se validan y se quitan duplicados"],
            ["Una serie JSON", "67.141 lecturas; los huecos quedan vacíos, no en cero"],
            ["Servicio de métricas", "Promedios, lo habitual y detección de caídas"],
          ].map(([t, d]) => <Caja key={t} titulo={t} texto={d} />)}
          <li className="flex flex-1 flex-col gap-3">
            <div className="flex-1 rounded-2xl bg-muted p-6"><h3 className="text-2xl font-bold">Dashboard</h3><p className="mt-2 text-muted-foreground">Gráficas y filtros</p></div>
            <div className="flex-1 rounded-2xl bg-muted p-6"><h3 className="text-2xl font-bold">Chatbot</h3><p className="mt-2 text-muted-foreground">Seis herramientas</p></div>
          </li>
        </ol>
        <p className="mt-10 text-2xl">Todo vive en un proyecto Next.js con TypeScript, desplegado en Vercel.</p>
      </Lamina>

      <Lamina titulo="La IA elige qué consultar; el código hace las cuentas">
        <div className="grid grid-cols-[1.35fr_1fr] items-center gap-14">
          <ol className="list-decimal space-y-5 pl-8 text-2xl leading-snug marker:font-bold marker:text-primary">
            <li>Gemini entiende la pregunta y elige una herramienta.</li>
            <li>El código valida los parámetros y calcula el resultado.</li>
            <li>Gemini redacta la respuesta en un formato fijo.</li>
            <li>Un verificador busca cada cifra en los datos. Si no existe, la devuelve para corregir.</li>
            <li>Si los dos modelos fallan, responden reglas con las mismas herramientas.</li>
          </ol>
          <Image src={capturaChat} alt="Chat con una respuesta y el detalle de cómo se obtuvo" className="mx-auto h-[64dvh] w-auto rounded-xl border print:h-[490px]" />
        </div>
      </Lamina>

      <Lamina titulo="Qué herramientas de IA usé y por qué">
        <table className="w-full text-left text-xl leading-snug">
          <thead><tr className="border-b-2 border-foreground"><th className="py-3 pr-6">Herramienta</th><th className="py-3 pr-6">Para qué</th><th className="py-3">Por qué</th></tr></thead>
          <tbody>
            {HERRAMIENTAS.map(([h, uso, razon]) => (
              <tr key={h} className="border-b align-top"><td className="w-[22%] py-5 pr-6 font-bold">{h}</td><td className="w-[36%] py-5 pr-6">{uso}</td><td className="py-5 text-muted-foreground">{razon}</td></tr>
            ))}
          </tbody>
        </table>
      </Lamina>

      <Lamina titulo="No le creí a la IA: la puse a prueba">
        <div className="grid grid-cols-[1fr_1.5fr] gap-16">
          <div>
            <p className="text-8xl font-extrabold tracking-tight">{resumen.aciertos} de {resumen.preguntas}</p>
            <p className="mt-3 text-2xl leading-snug">respuestas correctas en producción, con una mediana de {mediana} segundos</p>
            <p className="mt-6 text-xl text-muted-foreground">Es una muestra pequeña, con patrones definidos para este caso. Sirve para detectar errores, no para garantizar precisión.</p>
          </div>
          <ul className="space-y-6 text-2xl leading-snug">
            <li><strong>Mezcló los días.</strong> Respondió “entre semana” incluyendo fines de semana. Agregué ese filtro a las herramientas.</li>
            <li><strong>Se agotó la cuota.</strong> En la primera evaluación, 4 de 14 pasaron a reglas por límites o saturación. Agregué un segundo modelo.</li>
            <li><strong>Contrasté las cifras.</strong> Las respuestas de control se calcularon aparte, en Python, desde los CSV originales.</li>
          </ul>
        </div>
      </Lamina>

      <Lamina titulo="Lo que decidí no usar">
        <dl className="grid grid-cols-2 gap-x-16 gap-y-10 text-2xl leading-snug">
          {[
            ["RAG y base vectorial", "Son números en el tiempo. Se calculan, no se buscan por parecido."],
            ["Que la IA escriba SQL", "Seis consultas validadas cubren el caso y evitan consultas peligrosas o erróneas."],
            ["Base de datos", "La muestra es fija y cabe en memoria."],
            ["Un porcentaje de disponibilidad", "No se conoce el total de tiendas. Comparar con lo habitual es honesto."],
          ].map(([t, d]) => <div key={t}><dt className="font-bold">{t}</dt><dd className="mt-1 text-muted-foreground">{d}</dd></div>)}
        </dl>
      </Lamina>

      <Lamina titulo="Límites de hoy y siguiente paso">
        <div className="grid grid-cols-2 gap-16 text-2xl leading-snug">
          <div>
            <h3 className="font-bold">Límites</h3>
            <ul className="mt-4 list-disc space-y-3 pl-7 text-muted-foreground">
              <li>Solo 11 días: lo habitual no separa entre semana y fin de semana.</li>
              <li>El 25 % del periodo no tiene lecturas, casi todo de madrugada.</li>
              <li>Los datos muestran la caída, no su causa.</li>
            </ul>
          </div>
          <div>
            <h3 className="font-bold">Para llevarlo a producción</h3>
            <ul className="mt-4 list-disc space-y-3 pl-7 text-muted-foreground">
              <li>Recibir los cambios como eventos con Kinesis o Kafka.</li>
              <li>Guardarlos en una base de series de tiempo, por tienda y ciudad.</li>
              <li>Alertar al detectar la caída, sin esperar a que alguien mire.</li>
            </ul>
          </div>
        </div>
      </Lamina>

      <Lamina marca>
        <h2 className="max-w-[20ch] text-7xl leading-[1.05] font-extrabold tracking-tight">Ver la caída, entender su tamaño y poder comprobarlo</h2>
        <p className="mt-14 text-3xl font-bold">ai-interns-prueba.vercel.app</p>
        <p className="mt-3 text-3xl font-bold">github.com/Afandres/pulso-de-tiendas</p>
      </Lamina>
    </main>
  );
}

function Lamina({ titulo, marca, children }: { titulo?: string; marca?: boolean; children: React.ReactNode }) {
  return (
    <section data-lamina className={`flex min-h-dvh snap-start flex-col justify-center px-[7vw] py-10 print:h-[720px] print:min-h-0 print:break-after-page print:px-20 ${marca ? "bg-brand text-white" : "bg-background"}`}>
      {titulo && <h2 className="mb-10 max-w-[26ch] text-5xl leading-[1.1] font-extrabold tracking-tight text-balance">{titulo}</h2>}
      {children}
    </section>
  );
}

function Caja({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <li className="flex flex-1 flex-col justify-center rounded-2xl bg-muted p-6">
      <h3 className="text-2xl font-bold">{titulo}</h3>
      <p className="mt-2 text-muted-foreground">{texto}</p>
    </li>
  );
}
