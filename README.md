# botti — AI-Powered Dashboard

Dashboard y chatbot de disponibilidad de tiendas para la prueba técnica **AI-Powered Dashboard (Rappi Makers 2026)**. Convierte 201 CSV históricos de monitoreo sintético en una aplicación web con KPIs, serie temporal, patrones, anomalías, tabla exploratoria y un asistente conversacional con **Tool Calling determinista** en un widget flotante, usando la identidad visual de Rappi (naranja, negro y blanco).

- **Aplicación:** https://botti-rho.vercel.app
- **Repositorio:** https://github.com/david-rodj/botti
- **Stack:** Next.js 16 (App Router) + TypeScript + Tailwind CSS 4 + Recharts 3 + Zod 4 + Python 3 (biblioteca estándar) + Vercel.

## Qué incluye

1. **Dashboard:** KPIs ponderados por muestras, serie de 1 minuto, patrones por hora/día de semana, ranking de anomalías, tabla paginada a 50 filas y filtros de rango, horas, días y tipo de día.
2. **Chatbot `botti`:** botón flotante abajo a la derecha que abre una ventana compacta de conversación. `/api/chat` valida la solicitud y usa Google AI Studio (`gemini-3.1-flash-lite`, luego `gemini-3.5-flash-lite`). El LLM solo decide herramientas y redacta; los cálculos los hace TypeScript.
3. **Calidad y alcance:** panel con inventario SHA-256, duplicados, overlaps, conflictos, huecos, cobertura y método de anomalías.
4. **Interfaz con identidad Rappi:** paleta naranja `#FF441F`, negro `#1A1A1A`, blanco y neutros cálidos; tipografía Archivo para UI/display e IBM Plex Mono para timestamps y cifras.

## Interfaz y widget de chat

- **Layout de escritorio:** cabecera negra con acento naranja, hero editorial, deck de filtros, tira de KPIs (la primera celda en naranja Rappi), gráfico principal tipo área con degradado naranja y bitácora de anomalías al costado. Debajo: patrones por hora/día, tabla paginada y ledger de calidad.
- **Gráfico principal:** máximo 600 puntos representados, sin animaciones y con `connectNulls={false}`; los huecos reales parten la serie y no se interpolan.
- **Botón flotante:** fijo abajo a la derecha, circular, naranja Rappi, con `aria-label` y `aria-expanded`.
- **Ventana del chat:** anclada abajo a la derecha (máx. 400 px de ancho por 600 px de alto); en móvil usa `calc(100vw - 1.5rem)` y `min(70vh, 600px)`. Incluye cabecera oscura con botón cerrar, mensajes con scroll, sugerencias iniciales, estado de carga, errores y metadatos discretos del proveedor/herramientas.
- **Comportamiento:** al abrir enfoca el textarea; `Escape` o el botón de cerrar cierran la ventana y devuelven el foco al botón flotante; la conversación se conserva al cerrar y reabrir.
- **Verificación visual:** revisada con capturas en escritorio 1440 px y móvil emulado de 390 px sin desbordamiento horizontal del documento.

## Decisiones de arquitectura

- **Datos en `src/data/generated/` importados estáticamente:** una única fuente para dashboard y herramientas, sin `fs` ni bases de datos en Vercel. Los CSV crudos (`raw-csv/`) y salidas locales (`data/`) están ignorados por Git.
- **Sin Vector DB:** los embeddings no calculan sumas, deltas ni orden temporal. Se usan funciones puras sobre series estructuradas.
- **Sin PapaParse ni Vercel AI SDK:** el CSV se procesa una sola vez en Python y los proveedores se consumen con `fetch` nativo compatible con OpenAI, lo que mantiene el control de timeouts, límites y fallback.
- **Zona horaria:** `ts_utc` ordena y calcula; `America/Bogota` (GMT-5) se usa para horas, días, fines de semana y visualización.
- **Sin BD externa ni LLM local:** compatible con el portátil de desarrollo (i5, 16 GB RAM, sin CUDA).

## Requisitos y puesta en marcha

Requisitos: Node.js LTS, npm, Python 3 y Git. No se requiere Docker ni Ollama.

```bash
npm install
cp .env.example .env.local
# completa GOOGLE_GENERATIVE_AI_API_KEY y, si quieres,
# GEMINI_MODEL / GEMINI_FALLBACK_MODEL
npm run dev
```

Abre `http://localhost:3000`.

### Variables de entorno

| Variable | Uso |
| --- | --- |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Clave server-only de Google AI Studio. |
| `GEMINI_MODEL` | Default `gemini-3.1-flash-lite`. |
| `GEMINI_FALLBACK_MODEL` | Default `gemini-3.5-flash-lite`. |

Ninguna variable usa prefijo `NEXT_PUBLIC_`; las claves solo se leen en el Route Handler.

### Regenerar datos (ETL)

Coloca los CSV crudos en `raw-csv/` y ejecuta:

```powershell
py -m venv .venv
.venv\Scripts\activate
python scripts/prepare_data.py --input raw-csv --output src/data/generated --audit-output data
```

El script:

- Inventaría todos los `*.csv` (no depende del nombre para ordenar ni fechar) y deduplica archivos idénticos por **SHA-256**.
- Audita `metric (sf_metric)`, `Plot name`, etiquetas TZ y cantidad de columnas.
- Hace unpivot de 367 columnas a formato largo, parsea fechas de Bogotá a UTC y rechaza valores vacíos/inválidos/negativos explícitamente.
- Ordena por `(metric, plot_name, ts_utc)`, elimina overlaps idénticos y excluye claves con valores conflictivos, registrando ejemplos.
- Calcula `gap_sec`, `delta_prev` y `pct_change` solo cuando `0 < gap_sec <= 30`; deriva `date`, `hour`, `day_of_week` e `is_weekend` en Bogotá.
- Detecta anomalías con IQR 3× (con fallback por percentiles si el IQR no es robusto) y agrupa pares caída/rebote separados 240–360 s sin huecos.
- Genera `availability_1m.json`, `daily_summaries.json`, `anomalies.json`, `quality.json` y la auditoría local `data/availability_10s.csv`.

El comando falla con mensaje claro si falta la entrada, no hay CSV, cambian las métricas/TZ o alguna validación de salida no se cumple.

## Resultados del ETL con los datos entregados

- **Archivos encontrados:** 201 CSV (el plan esperaba 202; el script imprime advertencia y procesa los 201).
- **Hashes únicos:** 197; **4 duplicados exactos** detectados por SHA-256 (incluido `(40) = (41)`).
- **Celdas parseadas:** 67,676; **observaciones válidas:** 67,141; **rechazadas:** 0.
- **Overlaps eliminados:** 535; **conflictos:** 0.
- **Rango UTC:** `2026-02-01T11:11:20Z` → `2026-02-11T20:00:00Z` (Bogotá: 1–11 feb 2026).
- **Puntos de 1 minuto:** 14,930 (incluye minutos vacíos para romper la línea).
- **Huecos > 30 s:** 17; el mayor mide 22,280 s (~6.19 h).
- **Anomalías:** 4,934 señales agrupadas (3,880 simples y 1,054 pares caída/rebote). El conteo es alto porque la serie sintética tiene saltos de gran magnitud; son señales estadísticas exploratorias, no incidentes confirmados.
- **Tamaños minificados:** `availability_1m.json` 1.48 MB (239 KB gzip), `anomalies.json` 930 KB (103 KB gzip), `daily_summaries.json` 2.6 KB, `quality.json` 4.5 KB.

> **Alcance de la métrica:** `synthetic_monitoring_visible_stores` es un conteo sintético/agregado de tiendas visibles. No representa eventos individuales `online`/`offline` por tienda ni permite calcular porcentaje de uptime, tiendas online o causas raíz.

## Arquitectura de `/api/chat`

- **Entrada:** `POST` con `{ messages: ChatMessage[], filters: FilterState }`; máximo 12 KB de cuerpo, hasta 4 mensajes alternados, 1,200 caracteres por mensaje y 4,000 en total.
- **Herramientas P0:**
  - `get_kpis`: último valor, promedio ponderado, mínimo, máximo, muestras.
  - `get_timeseries`: hasta 96 puntos compactos (por defecto 48; presupuesto ≤ 4,000 caracteres).
  - `get_patterns`: promedios por hora, día de semana o tipo de día en Bogotá.
  - `get_anomalies`: total y top 5 por severidad.
  - `get_data_quality`: resumen o listas acotadas de huecos, conflictos o archivos.
- Las herramientas aplican por defecto los **filtros activos del dashboard**. Si el usuario pide explícitamente “entre semana”, “fin de semana”, horas o rangos, el modelo envía un `filters` parcial y la tool devuelve `effectiveFilters`.
- **Límites:** máximo dos rondas de herramientas, una tool por ronda, sin llamadas en paralelo; deadline global de 25 s; timeout de 8 s por intento; `max_tokens` 400; salida de tool ≤ 4,000 caracteres.
- **Proveedor y fallback:** Gemini 3.1 Flash Lite → Gemini 3.5 Flash Lite. El endpoint nunca devuelve claves, stack traces ni body del proveedor; el dashboard funciona aunque el LLM esté caído.
- **Rate limit:** cooldown en cliente y límite en memoria por IP como medida best-effort (12 solicitudes/minuto). En serverless no es un límite global persistente.
- **Acción `applyDashboardFilter`:** fuera del MVP (P1); no se afirma que el chat cambie los filtros del dashboard.

## Seguridad y despliegue

- `.env*` está ignorado salvo `.env.example`; `raw-csv/`, `data/`, `.venv/`, `.next/` y `.vercel/` también están ignorados.
- Los JSON versionados en `src/data/generated/` permiten que Vercel construya sin Python ni CSV crudos.
- `/api/chat` usa runtime Node.js, `Cache-Control: no-store`, validación Zod, abortos por deadline y mensajes de error uniformes.

Verificación local recomendada antes de desplegar:

```bash
npm run lint
npx tsc --noEmit
npm run build
```

Despliegue en Vercel:

```bash
npx vercel env add GOOGLE_GENERATIVE_AI_API_KEY production
npx vercel env add GEMINI_MODEL production
npx vercel env add GEMINI_FALLBACK_MODEL production
npx vercel deploy --prod
```

Configura las mismas variables en Preview si se usan ramas o entornos de revisión.

## Pruebas manuales del chat

Preguntas sugeridas:

- ¿Cuál es el promedio del rango activo? → debe coincidir con el KPI del dashboard (3,208,766.74 sobre el rango completo).
- ¿Cuál fue la hora con mayor promedio entre semana? → 17:00, 5,383,606.44.
- ¿Cuál fue la hora con mayor promedio en fin de semana? → 15:00, 5,200,367.02.
- ¿Cuántos huecos hay y cuál es el más largo? → 17 huecos; el mayor 22,280 s.
- ¿Cuál es la anomalía más severa? → ranking por severidad con nota de que es señal estadística.
- Filtra el dashboard a horas sin datos (por ejemplo 03:00) y pregunta por el promedio → debe responder que no hay datos.

Casos negativos comprobados: JSON malformado (400), filtro de hora 25 (400), roles no alternados, `limit` fuera de rango, body > 12 KB (413) y proveedor primario no disponible (fallback o 503 controlado).

Widget comprobado con automatización de navegador: abrir con el botón flotante, foco en `#botti-chat-input`, consulta real con respuesta numérica correcta, cierre con `Escape` devolviendo foco al botón, reapertura conservando los mensajes y ventana dentro de un viewport móvil de 390 px.
