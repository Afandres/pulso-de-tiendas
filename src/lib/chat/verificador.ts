// Comprueba que cada cifra de la respuesta exista en los resultados calculados por el código.
const MES = "ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic";
const FECHAS_Y_HORAS = [
  /\d{4}-\d{2}-\d{2}/g,
  /\b\d{1,2}:\d{2}(:\d{2})?/g,
  new RegExp(`\\b\\d{1,2}(\\s*(,|y|al|a)\\s*\\d{1,2})*\\s+(de\\s+)?(${MES})[a-z]*`, "gi"),
  /\b202\d\b/g,
];
const CIFRA = /(\d{1,3}(?:[.\s]\d{3})+(?!\d)|\d+)(?:[.,](\d+))?\s*(millones|millón|mil\b|%)?/gi;
const ENTERO_TRIVIAL = 31;

type Cifra = { texto: string; valor: number; esPorcentaje: boolean };

export function extraerCifras(texto: string): Cifra[] {
  const limpio = FECHAS_Y_HORAS.reduce((t, patron) => t.replace(patron, " "), texto);
  return [...limpio.matchAll(CIFRA)].map(([original, entero, decimal, unidad]) => {
    const factor = /^mill/i.test(unidad ?? "") ? 1e6 : /^mil$/i.test(unidad ?? "") ? 1e3 : 1;
    const valor = Number(`${entero.replace(/[.\s]/g, "")}.${decimal ?? 0}`) * factor;
    return { texto: original.trim(), valor, esPorcentaje: unidad === "%" };
  });
}

function numerosDe(dato: unknown, lista: number[] = []): number[] {
  if (typeof dato === "number") lista.push(Math.abs(dato));
  else if (dato && typeof dato === "object") Object.values(dato).forEach((v) => numerosDe(v, lista));
  return lista;
}

/** Devuelve las cifras sin respaldo. Ignora enteros pequeños, como "3 caídas". */
export function cifrasSinRespaldo(respuesta: string, evidencia: unknown, pregunta = ""): string[] {
  const conocidos = [...numerosDe(evidencia), ...extraerCifras(pregunta).map((c) => c.valor)];
  return extraerCifras(respuesta)
    .filter((c) => c.esPorcentaje || c.valor > ENTERO_TRIVIAL)
    .filter((c) => !conocidos.some((n) => Math.abs(n - c.valor) <= (c.esPorcentaje ? 0.6 : n * 0.02)))
    .map((c) => c.texto);
}
