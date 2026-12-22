// Une los CSV originales en una sola serie sin duplicados.
// Uso: npm run datos -- <carpeta-con-los-csv>
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const PASO_MS = 10_000;
const COLUMNAS_META = 4;
const MESES = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };

const carpeta = process.argv[2];
if (!carpeta) throw new Error("Indica la carpeta con los CSV originales.");

// La hora local de Colombia se guarda como si fuera UTC: así no depende de la zona del servidor.
function leerFecha(encabezado) {
  const m = /^\w{3} (\w{3}) (\d{2}) (\d{4}) (\d{2}):(\d{2}):(\d{2}) GMT-0500/.exec(encabezado);
  if (!m) throw new Error(`Fecha no reconocida: ${encabezado}`);
  return Date.UTC(+m[3], MESES[m[1]], +m[2], +m[4], +m[5], +m[6]);
}

const lecturas = new Map();
const archivos = readdirSync(carpeta).filter((n) => n.endsWith(".csv"));
let crudas = 0;

for (const nombre of archivos) {
  const [encabezados, valores] = readFileSync(join(carpeta, nombre), "latin1")
    .trim()
    .split(/\r?\n/)
    .map((linea) => linea.split(",").map((celda) => celda.replace(/^"|"$/g, "")));
  for (let i = COLUMNAS_META; i < encabezados.length; i++) {
    const t = leerFecha(encabezados[i]);
    const valor = Number(valores[i]);
    if (valores[i] === "" || !Number.isInteger(valor) || valor < 0) throw new Error(`Valor inválido en ${nombre}: ${valores[i]}`);
    if (lecturas.has(t) && lecturas.get(t) !== valor) throw new Error(`Valores en conflicto en ${encabezados[i]}`);
    lecturas.set(t, valor);
    crudas++;
  }
}

const tiempos = [...lecturas.keys()].sort((a, b) => a - b);
const inicio = tiempos[0];
const total = (tiempos.at(-1) - inicio) / PASO_MS + 1;
const valores = Array.from({ length: total }, (_, i) => lecturas.get(inicio + i * PASO_MS) ?? null);

writeFileSync(
  new URL("../src/data/disponibilidad.json", import.meta.url),
  JSON.stringify({ inicio, archivos: archivos.length, lecturasCrudas: crudas, lecturasUnicas: lecturas.size, valores }),
);
console.log({ archivos: archivos.length, crudas, unicas: lecturas.size, posiciones: total });
