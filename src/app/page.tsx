import { Panel } from "@/components/tablero/panel";
import { FILTRO_COMPLETO } from "@/lib/filtro";
import { obtenerTablero } from "@/lib/metricas";

export default function Inicio() {
  return <Panel inicial={obtenerTablero(FILTRO_COMPLETO)} />;
}
