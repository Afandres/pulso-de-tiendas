import { z } from "zod";
import { esquemaFiltro } from "@/lib/filtro";
import { obtenerTablero } from "@/lib/metricas";

export function GET(request: Request) {
  const filtro = esquemaFiltro.safeParse(Object.fromEntries(new URL(request.url).searchParams));
  if (!filtro.success) return Response.json({ error: z.prettifyError(filtro.error) }, { status: 400 });
  return Response.json(obtenerTablero(filtro.data), { headers: { "Cache-Control": "public, max-age=300, s-maxage=86400" } });
}
