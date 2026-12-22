const VENTANA_MS = 60_000;
const MAXIMO = 15;
const registro = new Map<string, number[]>();

/** Límite por IP en memoria: protege la cuota de IA. En varias instancias haría falta Redis. */
export function permitir(ip: string, ahora = Date.now()): boolean {
  const recientes = (registro.get(ip) ?? []).filter((t) => ahora - t < VENTANA_MS);
  if (recientes.length >= MAXIMO) return false;
  if (registro.size > 5000) registro.clear();
  registro.set(ip, [...recientes, ahora]);
  return true;
}
