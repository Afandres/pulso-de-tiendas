import { z } from "zod";

export const PRIMER_DIA = "2026-02-01";
export const ULTIMO_DIA = "2026-02-11";

const fecha = z.iso.date().refine((f) => f >= PRIMER_DIA && f <= ULTIMO_DIA, {
  message: `La fecha debe estar entre ${PRIMER_DIA} y ${ULTIMO_DIA}`,
});

/** horaInicio se incluye y horaFin no: 9 a 12 cubre de 09:00 a 11:59. */
export const esquemaFiltro = z
  .object({
    desde: fecha.default(PRIMER_DIA),
    hasta: fecha.default(ULTIMO_DIA),
    horaInicio: z.coerce.number().int().min(0).max(23).default(0),
    horaFin: z.coerce.number().int().min(1).max(24).default(24),
  })
  .refine((f) => f.desde <= f.hasta, { message: "La fecha inicial debe ser anterior o igual a la final" })
  .refine((f) => f.horaInicio < f.horaFin, { message: "La hora inicial debe ser anterior a la final" });

export type Filtro = z.infer<typeof esquemaFiltro>;

/** El chat también puede separar entre semana y fin de semana. */
export const esquemaConsulta = esquemaFiltro.safeExtend({
  tipoDia: z.enum(["todos", "entre_semana", "fin_de_semana"]).default("todos"),
});
export type Consulta = Filtro & Partial<Pick<z.infer<typeof esquemaConsulta>, "tipoDia">>;

export const FILTRO_COMPLETO: Filtro = {
  desde: PRIMER_DIA,
  hasta: ULTIMO_DIA,
  horaInicio: 0,
  horaFin: 24,
};
