import { afterEach, describe, expect, it, vi } from "vitest";
import { responderPregunta, type Contenido, type LlamarModelo } from "./ai";
import { responderConReglas } from "./chat/respaldo";
import { cifrasSinRespaldo, extraerCifras } from "./chat/verificador";
import { FILTRO_COMPLETO } from "./filtro";

vi.spyOn(console, "info").mockImplementation(() => {});
vi.spyOn(console, "warn").mockImplementation(() => {});
afterEach(() => vi.clearAllMocks());

const funcion = (name: string, args: object): Contenido => ({ role: "model", parts: [{ functionCall: { name, args } }] });
const guion = (...salidas: (Contenido | Error)[]) =>
  vi.fn<LlamarModelo>(async () => {
    const s = salidas.shift();
    if (!s) throw new Error("sin guion");
    if (s instanceof Error) throw s;
    return { contenido: s, tokens: 10 };
  });
const preguntar = (texto: string, modelo: LlamarModelo) =>
  responderPregunta([{ rol: "usuario", texto }], FILTRO_COMPLETO, undefined, modelo);

describe("agente", () => {
  it("usa una herramienta y responde con cifras verificadas", async () => {
    const r = await preguntar("¿Pico del 6?", guion(
      funcion("resumen_periodo", { desde: "2026-02-06", hasta: "2026-02-06" }),
      funcion("responder", { respuesta: "El pico fue de 6.198.472 tiendas a las 16:01." }),
    ));
    expect(r).toMatchObject({ origen: "ia", medicion: { llamadas: 2, tokens: 20 } });
    expect(r.pasos.map((p) => p.herramienta)).toEqual(["resumen_periodo"]);
  });
  it("sugiere ver el día del que habla la respuesta", async () => {
    const r = await preguntar("¿Peor caída?", guion(funcion("responder", { respuesta: "Fue el martes 10 de febrero." })));
    expect(r.filtroSugerido).toMatchObject({ desde: "2026-02-10", hasta: "2026-02-10" });
  });
  it("devuelve al modelo una cifra inventada para que la corrija", async () => {
    const modelo = guion(
      funcion("responder", { respuesta: "Hubo 9.999.999 tiendas." }),
      funcion("responder", { respuesta: "El pico fue de 6.198.472 tiendas." }),
    );
    const r = await preguntar("¿Pico?", modelo);
    expect(r.respuesta).toContain("6.198.472");
    expect(modelo).toHaveBeenCalledTimes(2);
  });
  it("reintenta con el segundo modelo si el primero falla", async () => {
    const modelo = guion(new Error("429"), funcion("responder", { respuesta: "Listo." }));
    const r = await preguntar("Hola", modelo);
    expect(r.origen).toBe("ia");
    const [primero, segundo] = modelo.mock.calls.map(([p]) => p.modelo);
    expect(segundo).not.toBe(primero);
  });
  it("pasa al respaldo si el proveedor sigue fallando", async () => {
    const r = await preguntar("¿Cuál fue la peor caída?", guion(new Error("503"), new Error("503")));
    expect(r.origen).toBe("respaldo");
    expect(r.respuesta).toContain("16:18");
  });
  it("pasa al respaldo si insiste en cifras inventadas", async () => {
    const mala = () => funcion("responder", { respuesta: "Hubo 9.999.999 tiendas." });
    expect((await preguntar("¿Pico?", guion(mala(), mala(), mala(), mala(), mala()))).origen).toBe("respaldo");
  });
  it("informa al modelo si pide fechas inválidas", async () => {
    const modelo = guion(funcion("resumen_periodo", { desde: "2025-01-01" }), funcion("responder", { respuesta: "No tengo esa fecha." }));
    expect((await preguntar("¿Enero?", modelo)).pasos).toEqual([]);
  });
});

describe("verificador", () => {
  it("lee cifras en formato colombiano", () => {
    expect(extraerCifras("5.365.714 tiendas, 5,4 millones y -70,3 %").map((c) => c.valor)).toEqual([5365714, 5400000, 70.3]);
  });
  it("no confunde fechas ni horas con cifras", () => {
    expect(cifrasSinRespaldo("El martes 10 de febrero de 2026 a las 16:18, y del 1 al 11 de febrero", [])).toEqual([]);
  });
  it("acepta redondeos y rechaza lo demás", () => {
    expect(cifrasSinRespaldo("5,4 millones, 70 %", [5365714, -70.3])).toEqual([]);
    expect(cifrasSinRespaldo("4 millones, 50 %", [5365714, -70.3])).toEqual(["4 millones", "50 %"]);
  });
});

describe("respaldo sin IA", () => {
  const casos: [string, RegExp][] = [
    ["¿Qué pasó el martes 10 de febrero?", /16:18/],
    ["¿Hubo caídas el 5 de febrero?", /no detecté caídas/],
    ["¿Cuántas tiendas había el 10 de febrero a las 4:18 pm?", /16:18 había/],
    ["¿Cómo estuvo Bogotá?", /no lo permiten/],
    ["¿Qué datos faltan?", /huecos/],
    ["¿Qué pasó el 20 de febrero?", /del 1 al 11/],
    ["¿A qué hora hay más tiendas?", /en promedio/],
    ["asdf", /en promedio/],
  ];
  it.each(casos)("%s", (pregunta, esperado) => {
    expect(responderConReglas(pregunta, FILTRO_COMPLETO).respuesta).toMatch(esperado);
  });
});
