import crudo from "@/data/disponibilidad.json";
import type { Consulta, Filtro } from "./filtro";
import { MINUTO_MS, MINUTOS_DIA, aFecha, aFechaHora, aHora, deFecha, diaSemana } from "./tiempo";

const PASO_MS = 10_000;
const LECTURAS_POR_MINUTO = MINUTO_MS / PASO_MS;

/** Reglas de detección. Antes de las 08:30 hay pocas tiendas y cualquier cambio parece enorme. */
export const REGLAS = {
  minutoInicio: 8 * 60 + 30,
  umbral: -0.25,
  umbralCritico: -0.5,
  duracionMinima: 10,
  unirSiSeparadasPor: 30,
  diasMinimos: 5,
} as const;

const valores = crudo.valores as (number | null)[];
const inicioDatos = crudo.inicio;
const finDatos = inicioDatos + (valores.length - 1) * PASO_MS;
const base = deFecha(aFecha(inicioDatos));
const totalDias = (deFecha(aFecha(finDatos)) - base) / (MINUTOS_DIA * MINUTO_MS) + 1;

export function mediana(numeros: number[]): number {
  const orden = [...numeros].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[medio] : (orden[medio - 1] + orden[medio]) / 2;
}

const promedio = (n: number[]) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : null);
const redondear = (n: number | null) => (n === null ? null : Math.round(n));
const porcentaje = (n: number | null) => (n === null ? null : Math.round(n * 1000) / 10);

/** Promedio por minuto; null si no hay lecturas. Índice 0 = primer día a las 00:00. */
const porMinuto: (number | null)[] = Array.from({ length: totalDias * MINUTOS_DIA }, (_, m) => {
  const primera = (base + m * MINUTO_MS - inicioDatos) / PASO_MS;
  const lecturas: number[] = [];
  for (let i = Math.max(0, primera); i < primera + LECTURAS_POR_MINUTO; i++) {
    const v = valores[i];
    if (v != null) lecturas.push(v);
  }
  return promedio(lecturas);
});

/** Lo habitual: mediana de ese mismo minuto en los OTROS días, para que una caída no se compare consigo misma. */
const habitual: (number | null)[] = porMinuto.map((_, m) => {
  const dia = Math.floor(m / MINUTOS_DIA);
  const otros: number[] = [];
  for (let d = 0; d < totalDias; d++) {
    const v = d === dia ? null : porMinuto[d * MINUTOS_DIA + (m % MINUTOS_DIA)];
    if (v !== null) otros.push(v);
  }
  return otros.length >= REGLAS.diasMinimos ? mediana(otros) : null;
});

function desviacionMinuto(m: number): number | null {
  const real = porMinuto[m];
  const esperado = habitual[m];
  if (real == null || !esperado || m % MINUTOS_DIA < REGLAS.minutoInicio) return null;
  return real / esperado - 1;
}

/** Compara la suma real con la habitual en los mismos minutos. */
function desviacion(minutos: number[]): number | null {
  let real = 0;
  let esperado = 0;
  for (const m of minutos) {
    if (desviacionMinuto(m) === null) continue;
    real += porMinuto[m]!;
    esperado += habitual[m]!;
  }
  return esperado ? real / esperado - 1 : null;
}

function esDelTipo(t: number, tipo: Consulta["tipoDia"]) {
  const dia = new Date(t).getUTCDay();
  const finDeSemana = dia === 0 || dia === 6;
  return tipo === "entre_semana" ? !finDeSemana : tipo === "fin_de_semana" ? finDeSemana : true;
}

function minutosDe(f: Consulta): number[] {
  const primero = (deFecha(f.desde) - base) / MINUTO_MS;
  const ultimo = (deFecha(f.hasta) - base) / MINUTO_MS + MINUTOS_DIA;
  const lista: number[] = [];
  for (let m = primero; m < ultimo; m++) {
    const hora = Math.floor((m % MINUTOS_DIA) / 60);
    const t = base + m * MINUTO_MS;
    const enHorario = hora >= f.horaInicio && hora < f.horaFin;
    const enDatos = t + MINUTO_MS > inicioDatos && t <= finDatos;
    if (enHorario && enDatos && esDelTipo(t, f.tipoDia)) lista.push(m);
  }
  return lista;
}

export type Caida = {
  id: string;
  fecha: string;
  dia: string;
  inicio: string;
  fin: string;
  duracionMin: number;
  peorDesviacionPct: number;
  peorMomento: string;
  valorPeor: number;
  habitualPeor: number;
  severidad: "crítica" | "moderada";
};

/** Tramos de al menos 10 min con 25 % o más por debajo de lo habitual; une los que están a 30 min o menos. */
export function detectarCaidas(desvios: (number | null)[]): { inicio: number; fin: number }[] {
  const tramos: { inicio: number; fin: number }[] = [];
  let abierto: number | null = null;
  for (let m = 0; m <= desvios.length; m++) {
    const d = desvios[m] ?? null;
    if (d !== null && d <= REGLAS.umbral) {
      abierto ??= m;
    } else if (abierto !== null) {
      if (m - abierto >= REGLAS.duracionMinima) tramos.push({ inicio: abierto, fin: m - 1 });
      abierto = null;
    }
  }
  return tramos.reduce<{ inicio: number; fin: number }[]>((unidos, t) => {
    const previo = unidos.at(-1);
    if (previo && t.inicio - previo.fin <= REGLAS.unirSiSeparadasPor) previo.fin = t.fin;
    else unidos.push({ ...t });
    return unidos;
  }, []);
}

const todasLasCaidas: { caida: Caida; desdeMin: number; hastaMin: number }[] = detectarCaidas(
  porMinuto.map((_, m) => desviacionMinuto(m)),
).map(({ inicio, fin }) => {
  let peor = inicio;
  for (let m = inicio; m <= fin; m++) {
    if ((desviacionMinuto(m) ?? 0) < (desviacionMinuto(peor) ?? 0)) peor = m;
  }
  const t = base + inicio * MINUTO_MS;
  const desvio = desviacionMinuto(peor)!;
  const caida: Caida = {
    id: aFechaHora(t),
    fecha: aFecha(t),
    dia: diaSemana(aFecha(t)),
    inicio: aHora(t),
    fin: aHora(base + fin * MINUTO_MS),
    duracionMin: fin - inicio + 1,
    peorDesviacionPct: porcentaje(desvio)!,
    peorMomento: aHora(base + peor * MINUTO_MS),
    valorPeor: redondear(porMinuto[peor])!,
    habitualPeor: redondear(habitual[peor])!,
    severidad: desvio <= REGLAS.umbralCritico ? "crítica" : "moderada",
  };
  return { caida, desdeMin: inicio, hastaMin: fin };
});

export function obtenerCaidas(f: Consulta): Caida[] {
  const minutos = new Set(minutosDe(f));
  return todasLasCaidas
    .filter((c) => {
      for (let m = c.desdeMin; m <= c.hastaMin; m++) if (minutos.has(m)) return true;
      return false;
    })
    .map(({ caida }) => caida)
    .sort((a, b) => a.peorDesviacionPct - b.peorDesviacionPct);
}

function extremos(minutos: number[]) {
  let max: { valor: number; momento: string } | null = null;
  let min: { valor: number; momento: string } | null = null;
  for (const m of minutos) {
    const primera = (base + m * MINUTO_MS - inicioDatos) / PASO_MS;
    for (let i = Math.max(0, primera); i < primera + LECTURAS_POR_MINUTO; i++) {
      const valor = valores[i];
      if (valor == null) continue;
      const momento = () => aFechaHora(inicioDatos + i * PASO_MS);
      if (!max || valor > max.valor) max = { valor, momento: momento() };
      if (!min || valor < min.valor) min = { valor, momento: momento() };
    }
  }
  return { max, min };
}

export function obtenerResumen(f: Consulta) {
  const minutos = minutosDe(f);
  const conDatos = minutos.filter((m) => porMinuto[m] !== null);
  const { max, min } = extremos(minutos);
  return {
    promedio: redondear(promedio(conDatos.map((m) => porMinuto[m]!))),
    maximo: max,
    minimo: min,
    desviacionPct: porcentaje(desviacion(conDatos)),
    coberturaPct: minutos.length ? porcentaje(conDatos.length / minutos.length)! : 0,
    totalCaidas: obtenerCaidas(f).length,
  };
}

const TAMANOS_MIN = [1, 2, 5, 10, 15, 30, 60];
const PUNTOS_MAX = 420;

/** Serie agrupada para que la gráfica no reciba más puntos de los que puede mostrar. */
export function obtenerSerie(f: Filtro) {
  const minutos = minutosDe(f);
  if (!minutos.length) return { minutosPorPunto: 1, puntos: [] };
  const tamano = TAMANOS_MIN.find((n) => minutos.length / n <= PUNTOS_MAX) ?? 60;
  const grupos = new Map<number, number[]>();
  for (const m of minutos) {
    const clave = Math.floor(m / tamano);
    grupos.set(clave, [...(grupos.get(clave) ?? []), m]);
  }
  const claves = [...grupos.keys()];
  const puntos = claves.flatMap((clave, i) => {
    const grupo = grupos.get(clave)!;
    const de = (serie: (number | null)[]) =>
      redondear(promedio(grupo.map((m) => serie[m]).filter((v): v is number => v !== null)));
    const punto = { t: base + clave * tamano * MINUTO_MS, real: de(porMinuto), habitual: de(habitual) };
    // Un salto por el filtro de horas corta la línea en vez de unir dos días.
    const salto = i > 0 && clave - claves[i - 1] > 1;
    return salto ? [{ t: punto.t - 1, real: null, habitual: null }, punto] : [punto];
  });
  return { minutosPorPunto: tamano, puntos };
}

export function obtenerDias(f: Filtro) {
  const dias = [];
  for (let t = deFecha(f.desde); t <= deFecha(f.hasta); t += MINUTOS_DIA * MINUTO_MS) {
    const fecha = aFecha(t);
    const r = obtenerResumen({ ...f, desde: fecha, hasta: fecha });
    dias.push({
      fecha,
      dia: diaSemana(fecha),
      promedio: r.promedio,
      pico: r.maximo?.valor ?? null,
      horaPico: r.maximo?.momento.slice(11) ?? null,
      desviacionPct: r.desviacionPct,
      caidas: r.totalCaidas,
      parcial: t < inicioDatos || t + MINUTOS_DIA * MINUTO_MS > finDatos + PASO_MS,
    });
  }
  return dias;
}

export function obtenerPerfilHorario(f: Consulta) {
  const horas = new Map<number, number[]>();
  for (const m of minutosDe(f)) {
    const v = porMinuto[m];
    if (v === null) continue;
    const h = Math.floor((m % MINUTOS_DIA) / 60);
    horas.set(h, [...(horas.get(h) ?? []), v]);
  }
  return [...horas.entries()].sort(([a], [b]) => a - b).map(([hora, v]) => ({ hora, promedio: redondear(promedio(v))! }));
}

/** Desviación por día y hora, de 09:00 a 23:00. */
export function obtenerMapaCalor(f: Filtro) {
  const dias = [];
  for (let t = deFecha(f.desde); t <= deFecha(f.hasta); t += MINUTOS_DIA * MINUTO_MS) {
    const inicioDia = (t - base) / MINUTO_MS;
    const horas = [];
    for (let hora = Math.max(9, f.horaInicio); hora < f.horaFin; hora++) {
      const minutos = Array.from({ length: 60 }, (_, i) => inicioDia + hora * 60 + i);
      const conDatos = minutos.filter((m) => porMinuto[m] != null);
      horas.push({
        hora,
        promedio: redondear(promedio(conDatos.map((m) => porMinuto[m]!))),
        desviacionPct: porcentaje(desviacion(conDatos)),
      });
    }
    dias.push({ fecha: aFecha(t), horas });
  }
  return dias;
}

export function obtenerValorEn(fecha: string, hora: string) {
  const [h, min] = hora.split(":").map(Number);
  const m = (deFecha(fecha) - base) / MINUTO_MS + h * 60 + min;
  return {
    momento: `${fecha} ${hora}`,
    valor: redondear(porMinuto[m] ?? null),
    habitual: redondear(habitual[m] ?? null),
    desviacionPct: porcentaje(desviacionMinuto(m)),
  };
}

export function obtenerCalidad(f: Filtro) {
  const minutos = minutosDe(f);
  const huecos: { desde: string; hasta: string; minutos: number }[] = [];
  let inicio: number | null = null;
  let previo = 0;
  const cerrar = () => {
    if (inicio === null) return;
    huecos.push({
      desde: aFechaHora(base + inicio * MINUTO_MS),
      hasta: aFechaHora(base + (previo + 1) * MINUTO_MS),
      minutos: previo - inicio + 1,
    });
    inicio = null;
  };
  for (const m of minutos) {
    if (inicio !== null && m !== previo + 1) cerrar();
    if (porMinuto[m] === null) inicio ??= m;
    else cerrar();
    previo = m;
  }
  cerrar();
  return {
    archivos: crudo.archivos,
    lecturasCrudas: crudo.lecturasCrudas,
    lecturasUnicas: crudo.lecturasUnicas,
    primerDato: aFechaHora(inicioDatos),
    ultimoDato: aFechaHora(finDatos),
    coberturaPct: obtenerResumen(f).coberturaPct,
    huecos: huecos.sort((a, b) => b.minutos - a.minutos),
  };
}

export function obtenerTablero(f: Filtro) {
  return {
    filtro: f,
    resumen: obtenerResumen(f),
    serie: obtenerSerie(f),
    caidas: obtenerCaidas(f),
    perfilHorario: obtenerPerfilHorario(f),
    mapaCalor: obtenerMapaCalor(f),
    dias: obtenerDias(f),
  };
}

export type Tablero = ReturnType<typeof obtenerTablero>;
