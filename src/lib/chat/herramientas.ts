import { z } from "zod";
import { PRIMER_DIA, ULTIMO_DIA, esquemaConsulta, esquemaFiltro } from "@/lib/filtro";
import * as metricas from "@/lib/metricas";

const momento = z.object({
  fecha: z.iso.date().refine((f) => f >= PRIMER_DIA && f <= ULTIMO_DIA, { message: "Fecha fuera de los datos" }),
  hora: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Usa el formato HH:mm"),
});

type Herramienta = { etiqueta: string; descripcion: string; esquema: z.ZodType; ejecutar: (args: unknown) => object };

function definir<E extends z.ZodType>(h: {
  etiqueta: string;
  descripcion: string;
  esquema: E;
  ejecutar: (args: z.output<E>) => object;
}): Herramienta {
  return { ...h, ejecutar: (args) => h.ejecutar(h.esquema.parse(args)) };
}

/** Las únicas formas en que el chat puede leer los datos. Usan el mismo cálculo que el dashboard. */
export const HERRAMIENTAS: Record<string, Herramienta> = {
  resumen_periodo: definir({
    etiqueta: "Calculó el resumen del periodo",
    descripcion: "Promedio, máximo, mínimo, desviación frente a lo habitual y cobertura de un periodo.",
    esquema: esquemaConsulta,
    ejecutar: metricas.obtenerResumen,
  }),
  comparar_dias: definir({
    etiqueta: "Comparó los días",
    descripcion: "Una fila por día con promedio, pico, desviación y caídas. Para comparar días o hallar el mejor o el peor.",
    esquema: esquemaFiltro,
    ejecutar: (f) => ({ dias: metricas.obtenerDias(f) }),
  }),
  buscar_caidas: definir({
    etiqueta: "Buscó caídas",
    descripcion: "Caídas anómalas con inicio, fin, duración y peor momento, de la más grave a la menos grave.",
    esquema: esquemaFiltro,
    ejecutar: (f) => ({ caidas: metricas.obtenerCaidas(f) }),
  }),
  perfil_horario: definir({
    etiqueta: "Calculó el promedio por hora",
    descripcion: "Promedio de tiendas visibles para cada hora del día. Para saber a qué horas hay más o menos.",
    esquema: esquemaConsulta,
    ejecutar: (f) => ({ horas: metricas.obtenerPerfilHorario(f) }),
  }),
  valor_en_momento: definir({
    etiqueta: "Consultó un momento exacto",
    descripcion: "Tiendas visibles y valor habitual en una fecha y minuto concretos.",
    esquema: momento,
    ejecutar: (m) => metricas.obtenerValorEn(m.fecha, m.hora),
  }),
  calidad_datos: definir({
    etiqueta: "Revisó la calidad de los datos",
    descripcion: "Cobertura, huecos sin datos, primer y último dato, y número de lecturas.",
    esquema: esquemaFiltro,
    ejecutar: (f) => {
      const { huecos, ...resto } = metricas.obtenerCalidad(f);
      return { ...resto, totalHuecos: huecos.length, huecosMasLargos: huecos.slice(0, 12) };
    },
  }),
};

export type Paso = { herramienta: string; etiqueta: string; argumentos: unknown; resultado: object };

export function ejecutarHerramienta(nombre: string, argumentos: unknown): Paso {
  const h = Object.hasOwn(HERRAMIENTAS, nombre) ? HERRAMIENTAS[nombre] : undefined;
  if (!h) throw new Error(`La herramienta ${nombre} no existe`);
  return { herramienta: nombre, etiqueta: h.etiqueta, argumentos, resultado: h.ejecutar(argumentos) };
}
