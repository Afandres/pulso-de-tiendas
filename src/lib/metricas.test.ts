import { describe, expect, it } from "vitest";
import { FILTRO_COMPLETO, esquemaFiltro } from "./filtro";
import * as M from "./metricas";

const dia = (fecha: string, horaInicio = 0, horaFin = 24) => ({ desde: fecha, hasta: fecha, horaInicio, horaFin });

describe("resumen", () => {
  it("encuentra el pico real de los CSV", () => {
    expect(M.obtenerResumen(FILTRO_COMPLETO).maximo).toEqual({ valor: 6198472, momento: "2026-02-06 16:01" });
  });
  it("coincide con la cobertura medida en los CSV (75 %)", () => {
    expect(M.obtenerResumen(FILTRO_COMPLETO).coberturaPct).toBeCloseTo(75, 0);
  });
  it("devuelve vacío, no cero, donde no hay lecturas", () => {
    const r = M.obtenerResumen(dia("2026-02-03", 2, 5));
    expect(r).toMatchObject({ promedio: null, maximo: null, desviacionPct: null, coberturaPct: 0 });
  });
  it("no cuenta como hueco el tiempo posterior al último dato", () => {
    expect(M.obtenerResumen(dia("2026-02-11", 16, 20)).coberturaPct).toBe(0);
    expect(M.obtenerSerie(dia("2026-02-11", 16, 20)).puntos).toEqual([]);
  });
});

describe("caídas", () => {
  it("detecta la del 10 de febrero como la peor y crítica", () => {
    const [peor] = M.obtenerCaidas(FILTRO_COMPLETO);
    expect(peor).toMatchObject({ fecha: "2026-02-10", peorMomento: "16:18", severidad: "crítica" });
    expect(peor.peorDesviacionPct).toBeLessThan(-65);
  });
  it("no marca caídas en un día normal", () => {
    expect(M.obtenerCaidas(dia("2026-02-05"))).toEqual([]);
  });
  it("ignora tramos cortos y une los cercanos", () => {
    const d: number[] = Array(200).fill(0);
    d.fill(-0.3, 5, 10);
    d.fill(-0.3, 50, 65);
    d.fill(-0.6, 80, 95);
    expect(M.detectarCaidas(d)).toEqual([{ inicio: 50, fin: 94 }]);
  });
  it("cierra una caída que llega hasta el final", () => {
    expect(M.detectarCaidas(Array(12).fill(-0.4))).toEqual([{ inicio: 0, fin: 11 }]);
  });
});

describe("serie y calidad", () => {
  it("limita los puntos de la gráfica", () => {
    expect(M.obtenerSerie(FILTRO_COMPLETO).puntos.length).toBeLessThanOrEqual(420);
    expect(M.obtenerSerie(dia("2026-02-10", 15, 17)).minutosPorPunto).toBe(1);
  });
  it("ubica la hora con más tiendas entre semana en las 17:00", () => {
    const perfil = M.obtenerPerfilHorario({ ...FILTRO_COMPLETO, tipoDia: "entre_semana" });
    expect(perfil.reduce((a, b) => (b.promedio > a.promedio ? b : a)).hora).toBe(17);
  });
  it("lista los huecos de madrugada", () => {
    const { huecos } = M.obtenerCalidad(FILTRO_COMPLETO);
    expect(huecos[0].minutos).toBeGreaterThan(360);
    expect(huecos.some((h) => h.desde === "2026-02-08 19:01")).toBe(true);
  });
  it("marca como parciales el primer y el último día", () => {
    expect(M.obtenerDias(FILTRO_COMPLETO).filter((d) => d.parcial).map((d) => d.fecha)).toEqual(["2026-02-01", "2026-02-11"]);
  });
});

describe("tipo de día", () => {
  it("separa entre semana y fin de semana", () => {
    const semana = { ...FILTRO_COMPLETO, tipoDia: "entre_semana" as const };
    const finde = { ...FILTRO_COMPLETO, tipoDia: "fin_de_semana" as const };
    expect(M.obtenerResumen(semana).maximo?.momento).toBe("2026-02-06 16:01");
    expect(M.obtenerResumen(finde).maximo?.momento.slice(0, 10)).toBe("2026-02-07");
  });
});

describe("filtro", () => {
  it("rechaza fechas fuera de los datos y rangos invertidos", () => {
    expect(esquemaFiltro.safeParse({ desde: "2026-03-01" }).success).toBe(false);
    expect(esquemaFiltro.safeParse({ desde: "2026-02-05", hasta: "2026-02-02" }).success).toBe(false);
    expect(esquemaFiltro.safeParse({ horaInicio: 10, horaFin: 10 }).success).toBe(false);
  });
});
