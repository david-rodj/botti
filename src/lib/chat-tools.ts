import { mergeFilters } from "@/lib/filters";
import {
  dashboardData,
  queryAnomalies,
  queryKpis,
  queryPatterns,
  querySeries,
} from "@/lib/queries";
import {
  anomaliesArgsSchema,
  kpiArgsSchema,
  patternsArgsSchema,
  qualityArgsSchema,
  timeseriesArgsSchema,
} from "@/lib/schemas";
import type { FilterState } from "@/types";

export interface ToolDefinition {
  type: "function";
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export interface ToolExecutionResult {
  result: Record<string, unknown>;
  resultCount: number;
}

const FILTERS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  description:
    "Cambios opcionales sobre los filtros activos del dashboard. Omite este objeto para usar exactamente el alcance activo. Solo envíalo si el usuario pide explícitamente cambiar el rango, horas, días o tipo de día. from/to son ISO UTC y to es exclusivo; null quita el límite.",
  properties: {
    from: { type: ["string", "null"], description: "Inicio ISO UTC inclusivo o null." },
    to: { type: ["string", "null"], description: "Fin ISO UTC exclusivo o null." },
    hours: {
      type: "array",
      items: { type: "integer", minimum: 0, maximum: 23 },
      maxItems: 24,
      description: "Horas locales de Bogotá. Vacío significa todas.",
    },
    weekdays: {
      type: "array",
      items: { type: "integer", minimum: 1, maximum: 7 },
      maxItems: 7,
      description: "Días ISO (1 lunes a 7 domingo). Vacío significa todos.",
    },
    dayType: {
      type: "string",
      enum: ["all", "weekday", "weekend"],
      description: "Tipo de día.",
    },
  },
};

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "get_kpis",
      description:
        "Calcula KPIs deterministas sobre los datos filtrados: último valor, promedio ponderado por muestras, mínimo, máximo, número de muestras y minutos observados. Usa los filtros activos por defecto; si el usuario pide explícitamente entre semana, fin de semana, horas, días o un rango, debes enviar filters como cambio parcial.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: { filters: FILTERS_SCHEMA },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_timeseries",
      description:
        "Devuelve una serie temporal agregada y compacta (timestamp UTC, promedio y muestras) de los filtros activos. Úsala para tendencias o momentos concretos. Por defecto devuelve hasta 48 puntos; el máximo es 96.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          filters: FILTERS_SCHEMA,
          maxPoints: { type: "integer", minimum: 8, maximum: 96 },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_patterns",
      description:
        "Devuelve promedios ponderados y muestras agrupados por hora local de Bogotá, día de la semana o tipo de día. Usa dimension='hour' para patrones horarios, 'weekday' para días ISO 1..7 o 'day_type' para entre semana vs fin de semana. Si el usuario pide explícitamente solo entre semana o solo fin de semana, debes enviar filters:{dayType:'weekday'} o filters:{dayType:'weekend'}; las herramientas NO aplican ese alcance por su cuenta.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          filters: FILTERS_SCHEMA,
          dimension: { type: "string", enum: ["hour", "weekday", "day_type"] },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_anomalies",
      description:
        "Devuelve el total de anomalías estadísticas de los filtros activos y un ranking por severidad (máximo 5 elementos). kind puede ser 'drop_rebound' (pares caída/rebote agrupados) o 'single' (saltos simples).",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          filters: FILTERS_SCHEMA,
          kind: { type: "string", enum: ["drop_rebound", "single"] },
          limit: { type: "integer", minimum: 1, maximum: 5 },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_data_quality",
      description:
        "Consulta el reporte de calidad del ETL: inventario y duplicados SHA-256, conflictos, huecos temporales, cobertura, método de anomalías o listas acotadas. section puede ser 'summary' (por defecto), 'gaps', 'conflicts' o 'files'.",
      parameters: {
        type: "object",
        additionalProperties: false,
        properties: {
          section: {
            type: "string",
            enum: ["summary", "gaps", "conflicts", "files"],
          },
        },
      },
    },
  },
];

function compactKpi(result: ReturnType<typeof queryKpis>) {
  return {
    effectiveFilters: result.effectiveFilters,
    samples: result.samples,
    observedMinutes: result.observedMinutes,
    average: result.average,
    latest: result.latest,
    minimum: result.minimum,
    maximum: result.maximum,
  };
}

function executeQuality(section: string): ToolExecutionResult {
  const quality = dashboardData.quality;
  if (section === "gaps") {
    const items = quality.gaps.items.slice(0, 5);
    return {
      resultCount: items.length,
      result: {
        section,
        count: quality.gaps.count,
        totalMissingSeconds: quality.gaps.totalMissingSeconds,
        longestSeconds: quality.gaps.longestSeconds,
        items,
      },
    };
  }
  if (section === "conflicts") {
    const items = quality.conflicts.examples.slice(0, 5);
    return {
      resultCount: items.length,
      result: { section, count: quality.conflicts.count, items },
    };
  }
  if (section === "files") {
    const groups = quality.files.duplicateGroups.slice(0, 5);
    return {
      resultCount: groups.length,
      result: {
        section,
        total: quality.files.total,
        uniqueSha256: quality.files.uniqueSha256,
        duplicateFiles: quality.files.duplicateFiles,
        duplicateGroups: groups,
        unexpectedColumnCounts: quality.schema.unexpectedColumnCounts.slice(0, 5),
      },
    };
  }
  return {
    resultCount: 1,
    result: {
      section: "summary",
      files: {
        total: quality.files.total,
        uniqueSha256: quality.files.uniqueSha256,
        duplicateFiles: quality.files.duplicateFiles,
      },
      rows: quality.rows,
      conflicts: quality.conflicts.count,
      gaps: {
        count: quality.gaps.count,
        totalMissingSeconds: quality.gaps.totalMissingSeconds,
        longestSeconds: quality.gaps.longestSeconds,
      },
      coverage: quality.coverage,
      anomalyDetection: quality.anomalyDetection,
    },
  };
}

function charBudgetedSeries(
  filters: FilterState,
  requestedMaxPoints: number,
): ToolExecutionResult {
  let chosenMax = requestedMaxPoints;
  while (true) {
    const series = querySeries(filters, { maxPoints: chosenMax });
    const result = {
      effectiveFilters: series.effectiveFilters,
      downsampled: series.downsampled,
      sourcePointCount: series.sourcePointCount,
      points: series.points
        .filter((point) => point.samples > 0 && point.avg !== null)
        .map((point) => ({ t: point.ts, avg: point.avg, n: point.samples })),
    };
    if (JSON.stringify(result).length <= 4000 || chosenMax <= 8) {
      return { result, resultCount: result.points.length };
    }
    chosenMax = Math.max(8, Math.floor(chosenMax * 0.75));
  }
}

export function executeTool(
  name: string,
  rawArguments: unknown,
  activeFilters: FilterState,
): ToolExecutionResult {
  if (name === "get_kpis") {
    const args = kpiArgsSchema.parse(rawArguments ?? {});
    const filters = mergeFilters(activeFilters, args.filters);
    const kpi = queryKpis(filters);
    return {
      result: compactKpi(kpi) as unknown as Record<string, unknown>,
      resultCount: 1,
    };
  }

  if (name === "get_timeseries") {
    const args = timeseriesArgsSchema.parse(rawArguments ?? {});
    const filters = mergeFilters(activeFilters, args.filters);
    return charBudgetedSeries(filters, args.maxPoints ?? 48);
  }

  if (name === "get_patterns") {
    const args = patternsArgsSchema.parse(rawArguments ?? {});
    const filters = mergeFilters(activeFilters, args.filters);
    const patterns = queryPatterns(filters, args.dimension ?? "hour");
    const result: Record<string, unknown> = {
      effectiveFilters: patterns.effectiveFilters,
      dimension: patterns.dimension,
      rows: patterns.rows,
    };
    return { result, resultCount: patterns.rows.length };
  }

  if (name === "get_anomalies") {
    const args = anomaliesArgsSchema.parse(rawArguments ?? {});
    const filters = mergeFilters(activeFilters, args.filters);
    const anomalies = queryAnomalies(filters, {
      kind: args.kind,
      limit: args.limit ?? 5,
    });
    const result: Record<string, unknown> = {
      effectiveFilters: anomalies.effectiveFilters,
      method: anomalies.method,
      total: anomalies.total,
      items: anomalies.items,
      note: "Anomalías estadísticas exploratorias; no confirman incidentes ni causas.",
    };
    return { result, resultCount: anomalies.items.length };
  }

  if (name === "get_data_quality") {
    const args = qualityArgsSchema.parse(rawArguments ?? {});
    return executeQuality(args.section ?? "summary");
  }

  throw new Error(`Herramienta desconocida: ${name}`);
}
