export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ estado: "ok", ia: process.env.GEMINI_API_KEY ? "configurada" : "respaldo" });
}
