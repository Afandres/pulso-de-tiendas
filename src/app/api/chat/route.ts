import { z } from "zod";
import { responderPregunta } from "@/lib/ai";
import { esquemaFiltro } from "@/lib/filtro";
import { permitir } from "@/lib/limite";

export const maxDuration = 60;

const esquemaPeticion = z.object({
  mensajes: z
    .array(z.object({ rol: z.enum(["usuario", "asistente"]), texto: z.string().trim().min(1).max(1500) }))
    .min(1)
    .max(12)
    .refine((m) => m.at(-1)?.rol === "usuario", { message: "El último mensaje debe ser del usuario" }),
  filtro: esquemaFiltro,
});

/** Responde en líneas JSON: primero cada paso del agente y al final la respuesta. */
export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (!permitir(ip)) {
    return Response.json({ error: "Hiciste muchas preguntas seguidas. Espera un minuto y vuelve a intentar." }, { status: 429 });
  }
  const peticion = esquemaPeticion.safeParse(await request.json().catch(() => null));
  if (!peticion.success) return Response.json({ error: z.prettifyError(peticion.error) }, { status: 400 });

  const { mensajes, filtro } = peticion.data;
  const codificador = new TextEncoder();
  const flujo = new ReadableStream({
    async start(control) {
      const enviar = (dato: object) => {
        try {
          control.enqueue(codificador.encode(`${JSON.stringify(dato)}\n`));
        } catch {
          // La persona cerró la página: no hay a quién enviar.
        }
      };
      const respuesta = await responderPregunta(mensajes, filtro, (paso) => enviar({ tipo: "paso", etiqueta: paso.etiqueta }));
      enviar({ tipo: "respuesta", ...respuesta });
      try {
        control.close();
      } catch {
        // Ya estaba cerrado.
      }
    },
  });
  return new Response(flujo, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
