import { FILTRO_COMPLETO, PRIMER_DIA, ULTIMO_DIA, type Filtro } from "@/lib/filtro";
import type { Caida, obtenerCalidad, obtenerDias, obtenerPerfilHorario, obtenerResumen, obtenerValorEn } from "@/lib/metricas";
import { MINUTOS_DIA, MINUTO_MS, aFecha, deFecha, diaSemana, fechaLarga } from "@/lib/tiempo";
import { ejecutarHerramienta, type Paso } from "./herramientas";

// Motor de reglas: responde sin IA usando las mismas herramientas.
const numero = (n: number | null) => (n === null ? "sin datos" : n.toLocaleString("es-CO"));
const pct = (n: number) => `${Math.abs(n).toLocaleString("es-CO")} %`;
const frenteALoHabitual = (n: number | null) =>
  n === null ? "" : `, ${pct(n)} por ${n < 0 ? "debajo" : "encima"} de lo habitual`;
const normalizar = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

function buscarFecha(texto: string): string | null {
  const ultimo = deFecha(ULTIMO_DIA);
  const haceDias = (n: number) => aFecha(ultimo - n * MINUTOS_DIA * MINUTO_MS);
  const numerica = /\b(\d{1,2})\s*(?:de\s+)?feb/.exec(texto) ?? /2026-02-(\d{2})/.exec(texto);
  if (numerica) return `2026-02-${numerica[1].padStart(2, "0")}`;
  if (/\b(antier|anteayer)\b/.test(texto)) return haceDias(2);
  if (/\bayer\b/.test(texto)) return haceDias(1);
  if (/\bhoy\b/.test(texto)) return ULTIMO_DIA;
  for (let n = 0; n < 7; n++) {
    if (new RegExp(`\\b${normalizar(diaSemana(haceDias(n)))}\\b`).test(texto)) return haceDias(n);
  }
  return null;
}

function buscarHora(texto: string): string | null {
  const m = /\b(?:a las?\s+)?(\d{1,2}):(\d{2})\s*(am|pm)?|\ba las?\s+(\d{1,2})\s*(am|pm)?\b/.exec(texto);
  if (!m) return null;
  const sufijo = m[3] ?? m[5];
  const hora = (Number(m[1] ?? m[4]) % (sufijo ? 12 : 24)) + (sufijo === "pm" ? 12 : 0);
  return `${String(hora).padStart(2, "0")}:${m[2] ?? "00"}`;
}

export function responderConReglas(pregunta: string, filtroActivo: Filtro) {
  const texto = normalizar(pregunta);
  const fecha = buscarFecha(texto);
  const pasos: Paso[] = [];
  const usar = <T>(nombre: string, args: unknown): T => {
    const paso = ejecutarHerramienta(nombre, args);
    pasos.push(paso);
    return paso.resultado as T;
  };
  const terminar = (respuesta: string, filtroSugerido: Filtro | null = null) => ({ respuesta, filtroSugerido, pasos });

  if (fecha && (fecha < PRIMER_DIA || fecha > ULTIMO_DIA)) {
    return terminar("Solo tengo datos del 1 al 11 de febrero de 2026. Prueba con una fecha de ese rango.");
  }
  const f: Filtro = fecha ? { ...FILTRO_COMPLETO, desde: fecha, hasta: fecha } : filtroActivo;
  const periodo = f.desde === f.hasta ? `El ${fechaLarga(f.desde)}` : `Entre el ${fechaLarga(f.desde)} y el ${fechaLarga(f.hasta)}`;
  const filtroNuevo = fecha ? f : null;

  if (/ciudad|pais|restaurante|tienda (de|del|en|numero|id)\b|bogota|medellin|cali\b|mexico|por tienda|que tienda|cuales tiendas/.test(texto)) {
    return terminar(
      "Los datos no lo permiten: solo traen el total de tiendas visibles cada 10 segundos, sin tienda, ciudad ni país. Sí puedo decirte cuándo cayó ese total y cuánto.",
    );
  }

  const hora = buscarHora(texto);
  if (fecha && hora) {
    const v = usar<ReturnType<typeof obtenerValorEn>>("valor_en_momento", { fecha, hora });
    return terminar(
      v.valor === null
        ? `No hay lecturas el ${fechaLarga(fecha)} a las ${hora}. Es un hueco en los datos, no necesariamente una caída.`
        : `El ${fechaLarga(fecha)} a las ${hora} había ${numero(v.valor)} tiendas visibles${frenteALoHabitual(v.desviacionPct)}.`,
      filtroNuevo,
    );
  }

  if (/hueco|falta|calidad|cobertura|sin datos|lecturas|confiab/.test(texto)) {
    const c = usar<Omit<ReturnType<typeof obtenerCalidad>, "huecos"> & { totalHuecos: number }>("calidad_datos", f);
    return terminar(
      `${periodo} hay datos en el ${pct(c.coberturaPct)} del tiempo y ${c.totalHuecos} huecos. La mayor parte falta de madrugada, entre las 00:06 y las 06:11. Son periodos sin lecturas, no caídas confirmadas.`,
    );
  }

  if (/compar|cada dia|por dia|que dia|cual dia|mejor|dias/.test(texto)) {
    const { dias } = usar<{ dias: ReturnType<typeof obtenerDias> }>("comparar_dias", fecha ? filtroActivo : f);
    const validos = dias.filter((d) => d.desviacionPct !== null).sort((a, b) => b.desviacionPct! - a.desviacionPct!);
    if (validos.length) {
      const [mejor, peor] = [validos[0], validos.at(-1)!];
      return terminar(
        `Frente a lo habitual, el mejor día fue ${fechaLarga(mejor.fecha)}${frenteALoHabitual(mejor.desviacionPct)}. El más bajo fue ${fechaLarga(peor.fecha)}${frenteALoHabitual(peor.desviacionPct)}.`,
      );
    }
  }

  if (/caida|cayo|cayeron|caer|bajo|bajon|incidente|problema|fall|offline|peor|anomal|raro|paso/.test(texto)) {
    const { caidas } = usar<{ caidas: Caida[] }>("buscar_caidas", f);
    if (!caidas.length) return terminar(`${periodo} no detecté caídas de 25 % o más frente a lo habitual.`, filtroNuevo);
    const c = caidas[0];
    return terminar(
      `${periodo} detecté ${caidas.length} ${caidas.length === 1 ? "caída. Fue" : "caídas. La más grave fue"} el ${fechaLarga(c.fecha)}, de ${c.inicio} a ${c.fin}: a las ${c.peorMomento} había ${numero(c.valorPeor)} tiendas visibles, ${pct(c.peorDesviacionPct)} por debajo de lo habitual (${numero(c.habitualPeor)}). Los datos no indican la causa.`,
      { ...FILTRO_COMPLETO, desde: c.fecha, hasta: c.fecha },
    );
  }

  if (/que hora|a que horas|horario|por hora|franja/.test(texto)) {
    const { horas } = usar<{ horas: ReturnType<typeof obtenerPerfilHorario> }>("perfil_horario", f);
    if (horas.length) {
      const top = horas.reduce((a, b) => (b.promedio > a.promedio ? b : a));
      return terminar(`${periodo}, la hora con más tiendas visibles es la de las ${top.hora}:00, con ${numero(top.promedio)} en promedio.`);
    }
  }

  const r = usar<ReturnType<typeof obtenerResumen>>("resumen_periodo", f);
  if (r.promedio === null || !r.maximo) {
    return terminar(`${periodo} no hay lecturas en ese horario. Amplía el rango del filtro.`);
  }
  return terminar(
    `${periodo} hubo ${numero(r.promedio)} tiendas visibles en promedio${frenteALoHabitual(r.desviacionPct)}. El pico fue de ${numero(r.maximo.valor)} el ${fechaLarga(r.maximo.momento.slice(0, 10))} a las ${r.maximo.momento.slice(11)}.`,
    filtroNuevo,
  );
}
