# Pulso de tiendas

Dashboard de disponibilidad de tiendas con un chatbot que responde preguntas sobre los mismos datos.

- **App:** https://ai-interns-prueba.vercel.app
- **Presentación:** https://ai-interns-prueba.vercel.app/presentacion (se avanza con las flechas)
- **Requisitos y supuestos:** [REQUISITOS.md](REQUISITOS.md)

![Dashboard](docs/capturas/dashboard.png)

## Problema

Una persona de operaciones necesita saber rápido si la disponibilidad está normal, cuándo se cayó y qué tan grave fue. El total de tiendas cambia mucho durante el día, así que el número solo no dice si hay un problema.

## Solución

- **Indicadores** del periodo filtrado: promedio, pico, diferencia frente a lo habitual, caídas y tiempo con lecturas.
- **Gráfica** de lo real contra lo habitual a esa hora, con las caídas resaltadas.
- **Promedio por hora del día**, para ver a qué horas hay más tiendas visibles.
- **Resumir con IA:** un botón que pide al asistente lo más importante del periodo filtrado.
- **Mapa de calor** por día y hora; cada celda lleva a ese momento.
- **Tabla** de caídas y resumen día por día.
- **Chatbot** que conoce el filtro activo, muestra cómo obtuvo cada respuesta y puede llevar el dashboard al día del que habla.

## Qué hay en los datos

El enlace del caso entrega 201 CSV con una sola métrica: el total de tiendas visibles cada 10 segundos, del 1 al 11 de febrero de 2026. **No hay tienda individual, ciudad ni estado online/offline.** Son 69.128 lecturas, 67.141 únicas, con una cobertura del 75 % del tiempo.

Lo más relevante: el martes 10 de febrero, entre las 15:26 y las 16:38, las tiendas visibles estuvieron hasta 70,5 % por debajo de lo habitual.

## Arquitectura

```mermaid
flowchart LR
  CSV[201 CSV] -->|npm run datos| JSON[Serie única en JSON]
  JSON --> M[Servicio de métricas]
  M --> D[GET /api/datos] --> UI[Dashboard]
  M --> H[6 herramientas]
  UI -->|pregunta y filtro| C[POST /api/chat]
  C --> A[Agente]
  A <-->|elige herramienta| G[Gemini 3.5 Flash-Lite<br/>reserva: 3.1 Flash-Lite]
  A --> H
  A --> V[Verificador de cifras]
  A -.->|si ambos modelos fallan| R[Motor de reglas]
  R --> H
  V --> UI
```

| Capa | Ubicación |
|---|---|
| Interfaz | `src/components/tablero`, `src/app` |
| API | `src/app/api` |
| Métricas y detección de caídas | `src/lib/metricas.ts` |
| Agente de IA | `src/lib/ai.ts` |
| Herramientas, verificador y respaldo | `src/lib/chat` |
| Preparación de datos | `scripts/preparar-datos.mjs` |

### Cómo se define una caída

- **Habitual:** mediana del mismo minuto en los otros días. Usa la mediana para que un día malo no la distorsione.
- **Caída:** 25 % o más por debajo de lo habitual durante al menos 10 minutos, desde las 08:30. Es crítica a partir del 50 %.
- **Hueco:** un periodo sin lecturas se muestra vacío, nunca como cero ni como caída.

Los umbrales son una decisión propia, visible en `REGLAS` dentro de `src/lib/metricas.ts`.

## Decisiones

| Decisión | Por qué | Alternativa descartada |
|---|---|---|
| El modelo elige herramientas y el código calcula | Las cifras son reproducibles | Pasarle los CSV al modelo |
| Seis consultas validadas con zod | Cubren el caso y son seguras | Que la IA escriba SQL |
| Sin RAG | Son números en el tiempo: se calculan | Base vectorial |
| Archivo JSON en memoria | La muestra es fija y pequeña | Base de datos |
| Comparar con lo habitual | No se conoce el total de tiendas | Un "% de disponibilidad" inventado |
| Next.js en Vercel | Interfaz y API en un solo despliegue | Backend aparte en FastAPI |

## Uso de IA

**Para construir:** Claude Code, como copiloto para analizar los datos, programar, probar y desplegar, con un plan aprobado antes de escribir código. Se apoyó en guías de diseño, de visualización y de pruebas en navegador.

**Dentro del producto:** Gemini, mediante llamadas a funciones. Cada respuesta pasa por cuatro controles:
1. Los parámetros y la respuesta final se validan con zod.
2. El verificador busca cada cifra en los resultados calculados y devuelve al modelo las que no existen.
3. Hay tiempo límite y un segundo modelo con cuota propia.
4. Si ambos fallan, responde un motor de reglas con las mismas herramientas, y la interfaz lo indica.

**Cómo se validó:**
- **Contraste independiente:** las respuestas de control se calcularon aparte, en Python, desde los CSV originales.
- **Evaluación en producción:** 14 de 14 respuestas correctas, con una mediana de 4 segundos. Preguntas y resultados en [`evaluacion/`](evaluacion).
- **Errores encontrados:** la primera evaluación dio 12 de 14. Los dos fallos tenían la cifra correcta con la fecha en otro formato, y 4 respuestas pasaron a reglas por cuota o saturación. De ahí salieron el modelo de reserva y el formato de fechas.

La muestra es pequeña y sus patrones se definieron para este caso: sirve para detectar errores, no para garantizar precisión.

## Cómo correrlo

```bash
npm install
cp .env.example .env.local   # agrega GEMINI_API_KEY; sin clave, el chat responde con reglas
npm run dev                  # http://localhost:3000
```

Con Docker:

```bash
docker build -t pulso-de-tiendas .
docker run --rm -p 3000:3000 --env-file .env.local pulso-de-tiendas
```

## Pruebas

```bash
npm test                     # métricas, detección, agente, verificador y respaldo
npm run typecheck
npm run lint
npm run evaluar -- <url>     # 14 preguntas al chat real
```

Para regenerar la serie: `npm run datos -- <carpeta-con-los-csv>`.

## Limitaciones

- Con 11 días, lo habitual no distingue entre semana y fin de semana: los domingos parecen algo más bajos.
- El verificador comprueba que una cifra exista en los datos, no que esté bien interpretada. Ignora enteros de 31 o menos.
- La capa gratuita de Gemini permite 15 llamadas por minuto en el modelo principal.
- El límite de preguntas por IP vive en memoria: con varias instancias haría falta un almacén compartido.
- Los datos no indican la causa de las caídas.

## Cómo escalaría

1. **Ingesta:** cada cambio de estado como evento en Kinesis o Kafka.
2. **Almacenamiento:** base de series de tiempo, con detalle por tienda y ciudad.
3. **Detección:** un consumidor que compare con lo habitual por día de la semana y emita alertas.
4. **Consulta:** métricas agregadas en caché (Redis) y el agente como servicio aparte.
5. **IA:** cuota de pago, trazas por respuesta y la evaluación en cada despliegue.
