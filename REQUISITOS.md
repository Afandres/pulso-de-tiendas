# Requisitos del caso: AI-Powered Dashboard

## Obligatorios

| ID | Requisito del enunciado | Cómo se cumple |
|---|---|---|
| R1 | Aplicación web | Next.js con dashboard y chatbot en una sola pantalla |
| R2 | Dashboard de datos históricos: gráficos, tablas, métricas clave y filtros | KPI, serie de tiempo, mapa de calor día × hora, tabla de caídas y filtro de fecha y hora |
| R3 | Chatbot semántico integrado que responda sobre los datos mostrados | Agente que entiende lenguaje natural, consulta los datos con herramientas y conoce el filtro activo |
| R4 | Web desplegada | Vercel |
| R5 | Repositorio de GitHub | Repo con README |
| R6 | Presentación: qué herramientas de IA usé, cómo y por qué | PRESENTACION.md |
| R7 | Poder explicar todo lo construido | Pocas piezas, decisiones en una frase |
| R8 | Entrega por correo, asunto "AI Interns Prueba", antes de las 15:00 | CORREO.md; lo envía Andrés |

## Criterios de evaluación

**Explícitos**
- Que los datos se vean útiles y visualmente claros.
- "Queremos ver cómo piensan, no solo qué entregan."
- "Si no entendiste lo que construiste, no cuenta."

**Implícitos (lectura propia)**
- Haber entendido los datos reales y sus límites.
- Que el chatbot no invente cifras y admita lo que no sabe.
- Que la demo resista fallos del proveedor de IA.
- Criterio al usar la IA: qué se delegó, qué se cuestionó y cómo se validó.

## Qué contienen los datos

- El enunciado habla de un CSV; el enlace entrega un ZIP con 201 CSV, 4 de ellos copias exactas.
- Todos traen una sola métrica: `synthetic_monitoring_visible_stores`, un total cada 10 segundos.
- 69.128 lecturas crudas, 67.141 únicas, sin valores en conflicto entre archivos.
- Rango: 1 feb 2026 06:11:20 a 11 feb 2026 15:00:00, hora de Colombia (GMT-5).
- Cobertura del 75 %: faltan unas 6 horas cada madrugada (00:06 a 06:11) y hay otros huecos cortos.
- El 1 y el 11 de febrero son días parciales.

## Supuestos

| ID | Ambigüedad | Supuesto |
|---|---|---|
| S1 | El enunciado menciona cambios online/offline por tienda, pero no hay tienda, ciudad ni estado | Se analiza el total de tiendas visibles. El chatbot dice que no puede responder por tienda o ciudad |
| S2 | La métrica llega a 6,2 millones | Se muestra tal cual como "tiendas visibles según el monitoreo", sin afirmar que sean tiendas únicas |
| S3 | No hay total de tiendas, así que no existe un "% de disponibilidad" real | Se compara con lo habitual a esa misma hora en los otros días, y se rotula como comparación |
| S4 | Los huecos no indican su causa | Se muestran como "sin datos", nunca como cero ni como caída |
| S5 | "Hoy" y "ayer" en el chat | Se interpretan respecto al último dato: 11 feb 2026 |
| S6 | El correo pide enviar a mario.malagon y kiara.osorio; el PDF, a kiara.osorio y paula.rojas | Enviar a los tres |

## Fuera de alcance
Autenticación, datos en vivo, base de datos y predicción: el caso no los pide.
