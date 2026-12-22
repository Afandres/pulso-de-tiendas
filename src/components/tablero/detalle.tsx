import { CircleCheck, MessageCircle, OctagonAlert, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatoCorto, formatoDuracion, formatoPct, formatoPctSigno } from "@/lib/formato";
import type { Caida, Tablero } from "@/lib/metricas";
import { fechaCorta } from "@/lib/tiempo";

type Props = {
  caidas: Tablero["caidas"];
  dias: Tablero["dias"];
  alVer: (fecha: string) => void;
  alPreguntar: (c: Caida) => void;
};

export function Detalle({ caidas, dias, alVer, alPreguntar }: Props) {
  return (
    <section aria-label="Detalle" className="rounded-2xl border bg-card p-4 sm:p-6">
      <Tabs defaultValue="caidas">
        <TabsList>
          <TabsTrigger value="caidas">Caídas ({caidas.length})</TabsTrigger>
          <TabsTrigger value="dias">Día por día</TabsTrigger>
        </TabsList>

        <TabsContent value="caidas" className="mt-3">
          {caidas.length === 0 ? (
            <p className="flex items-center gap-2 py-8 text-base">
              <CircleCheck aria-hidden className="size-5 text-success" /> Ningún tramo bajó 25 % o más durante 10 minutos.
            </p>
          ) : (
            <ul className="divide-y">
              {caidas.map((c) => {
                const critica = c.severidad === "crítica";
                const Icono = critica ? OctagonAlert : TriangleAlert;
                return (
                  <li key={c.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4">
                    <div className="min-w-44 flex-1">
                      <p className="text-base font-bold first-letter:uppercase">{fechaCorta(c.fecha)}, {c.inicio} a {c.fin}</p>
                      <p className={`mt-0.5 flex items-center gap-1.5 text-sm font-medium ${critica ? "text-destructive" : "text-muted-foreground"}`}>
                        <Icono aria-hidden className="size-4" /> {critica ? "Crítica" : "Moderada"}, {formatoDuracion(c.duracionMin)}
                      </p>
                    </div>
                    <p className="min-w-52 flex-1 text-sm text-muted-foreground">
                      <strong className="text-lg text-foreground">{formatoPct(c.peorDesviacionPct)} menos</strong> a las {c.peorMomento}
                      <br />
                      {formatoCorto(c.valorPeor)} visibles, lo habitual es {formatoCorto(c.habitualPeor)}
                    </p>
                    <div className="flex gap-2">
                      <Button variant="outline" className="h-10" onClick={() => alVer(c.fecha)}>Ver ese día</Button>
                      <Button variant="ghost" className="h-10" onClick={() => alPreguntar(c)}><MessageCircle aria-hidden /> Preguntar</Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="dias" className="mt-3">
          <Table className="text-base">
            <TableHeader>
              <TableRow>
                <TableHead>Día</TableHead>
                <TableHead className="text-right">Promedio</TableHead>
                <TableHead className="text-right">Pico</TableHead>
                <TableHead className="text-right">Hora del pico</TableHead>
                <TableHead className="text-right">Frente a lo habitual</TableHead>
                <TableHead className="text-right">Caídas</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="tabular-nums">
              {dias.map((d) => (
                <TableRow key={d.fecha}>
                  <TableCell>
                    <button type="button" onClick={() => alVer(d.fecha)} className="cursor-pointer rounded font-semibold underline decoration-border underline-offset-4 hover:decoration-foreground">
                      {fechaCorta(d.fecha)}
                    </button>
                    {d.parcial && <span className="ml-2 text-sm text-muted-foreground">día incompleto</span>}
                  </TableCell>
                  <TableCell className="text-right">{formatoCorto(d.promedio)}</TableCell>
                  <TableCell className="text-right">{formatoCorto(d.pico)}</TableCell>
                  <TableCell className="text-right">{d.horaPico ?? "Sin datos"}</TableCell>
                  <TableCell className="text-right">{formatoPctSigno(d.desviacionPct)}</TableCell>
                  <TableCell className="text-right">{d.caidas}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TabsContent>
      </Tabs>
    </section>
  );
}
