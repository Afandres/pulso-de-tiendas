const entero = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 1 });
const millones = new Intl.NumberFormat("es-CO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatoEntero = (n: number | null) => (n === null ? "Sin datos" : entero.format(n));
export const formatoPct = (n: number | null) => (n === null ? "Sin datos" : `${decimal.format(Math.abs(n))}\u00a0%`);
export const formatoPctSigno = (n: number | null) =>
  n === null ? "Sin datos" : `${n > 0 ? "+" : n < 0 ? "−" : ""}${decimal.format(Math.abs(n))}\u00a0%`;
export const formatoCorto = (n: number | null) =>
  n === null ? "Sin datos" : n >= 1e6 ? `${millones.format(n / 1e6)} M` : n >= 1e4 ? `${entero.format(n / 1e3)} mil` : entero.format(n);
export const formatoDuracion = (min: number) =>
  min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60} min` : ""}`;
