// Hace preguntas con respuesta conocida al chat real y mide aciertos y tiempos.
// Uso: npm run evaluar -- https://ai-interns-prueba.vercel.app
import { readFileSync, writeFileSync } from "node:fs";

const url = process.argv[2] ?? "http://localhost:3000";
const EN_PARALELO = 2;
const PAUSA_MS = 9_000; // Respeta el límite por IP y la cuota gratuita del modelo.
const filtro = { desde: "2026-02-01", hasta: "2026-02-11", horaInicio: 0, horaFin: 24 };
const casos = JSON.parse(readFileSync(new URL("../evaluacion/preguntas.json", import.meta.url), "utf8"));

async function evaluar({ pregunta, debeIncluir, noDebeIncluir = [] }) {
  const r = await fetch(`${url}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mensajes: [{ rol: "usuario", texto: pregunta }], filtro }),
  });
  if (!r.ok) return { pregunta, acierto: false, origen: `HTTP ${r.status}`, respuesta: await r.text(), ms: 0 };
  const final = JSON.parse((await r.text()).trim().split("\n").at(-1));
  const coincide = (patron) => new RegExp(patron).test(final.respuesta);
  return {
    pregunta,
    acierto: debeIncluir.every(coincide) && !noDebeIncluir.some(coincide),
    origen: final.origen,
    ms: final.medicion.ms,
    tokens: final.medicion.tokens,
    modelo: final.medicion.modelo,
    herramientas: final.pasos.map((p) => p.herramienta),
    respuesta: final.respuesta,
  };
}

const resultados = [];
const cola = casos.entries();
await Promise.all(
  Array.from({ length: EN_PARALELO }, async () => {
    for (const [i, caso] of cola) {
      const pausa = new Promise((listo) => setTimeout(listo, PAUSA_MS));
      resultados[i] = await evaluar(caso);
      await pausa;
    }
  }),
);

const tiempos = resultados.map((r) => r.ms).sort((a, b) => a - b);
const resumen = {
  fecha: new Date().toISOString(),
  url,
  preguntas: resultados.length,
  aciertos: resultados.filter((r) => r.acierto).length,
  respondidasConIA: resultados.filter((r) => r.origen === "ia").length,
  medianaMs: tiempos[Math.floor(tiempos.length / 2)],
  maximoMs: tiempos.at(-1),
};
writeFileSync(new URL("../evaluacion/resultados.json", import.meta.url), `${JSON.stringify({ resumen, resultados }, null, 2)}\n`);
console.log(resumen);
for (const r of resultados) console.log(r.acierto ? "✓" : "✗", r.origen, `${r.ms} ms`, r.pregunta, r.acierto ? "" : `\n   ${r.respuesta}`);
