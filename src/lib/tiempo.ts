// Las fechas son hora de Colombia guardada como si fuera UTC (ver scripts/preparar-datos.mjs).
export const MINUTO_MS = 60_000;
export const MINUTOS_DIA = 1440;

const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DIAS_CORTOS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const MESES_CORTOS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** 2026-02-10 */
export const aFecha = (t: number) => new Date(t).toISOString().slice(0, 10);
/** 16:18 */
export const aHora = (t: number) => new Date(t).toISOString().slice(11, 16);
/** 2026-02-10 16:18 */
export const aFechaHora = (t: number) => `${aFecha(t)} ${aHora(t)}`;
export const deFecha = (fecha: string) => Date.parse(`${fecha}T00:00:00Z`);
export const diaSemana = (fecha: string) => DIAS[new Date(deFecha(fecha)).getUTCDay()];

/** martes 10 de febrero (todos los datos son de febrero) */
export const fechaLarga = (fecha: string) => `${diaSemana(fecha)} ${Number(fecha.slice(8))} de febrero`;

/** mar 10 feb */
export function fechaCorta(fecha: string) {
  const d = new Date(deFecha(fecha));
  return `${DIAS_CORTOS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES_CORTOS[d.getUTCMonth()]}`;
}
