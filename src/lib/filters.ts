import type {
  Anomaly,
  FilterState,
  IsoUtc,
  MinutePoint,
  PatternDimension,
  PatternRow,
} from "@/types";

const BOGOTA_OFFSET_MS = 5 * 60 * 60 * 1000;

export const DEFAULT_FILTERS: FilterState = {
  from: null,
  to: null,
  hours: [],
  weekdays: [],
  dayType: "all",
};

export const WEEKDAY_LABELS = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];

export interface BogotaParts {
  date: string;
  hour: number;
  minute: number;
  dayOfWeek: number; // ISO 1..7.
  isWeekend: boolean;
}

export function getBogotaParts(iso: IsoUtc): BogotaParts {
  const local = new Date(new Date(iso).getTime() - BOGOTA_OFFSET_MS);
  const dayOfWeek = local.getUTCDay() || 7;
  const year = local.getUTCFullYear();
  const month = String(local.getUTCMonth() + 1).padStart(2, "0");
  const day = String(local.getUTCDate()).padStart(2, "0");
  return {
    date: `${year}-${month}-${day}`,
    hour: local.getUTCHours(),
    minute: local.getUTCMinutes(),
    dayOfWeek,
    isWeekend: dayOfWeek >= 6,
  };
}

function uniqueSorted(values: number[]): number[] {
  return [...new Set(values)].sort((left, right) => left - right);
}

export function mergeFilters(
  base: FilterState,
  patch?: Partial<FilterState>,
): FilterState {
  if (!patch) {
    return {
      ...base,
      hours: uniqueSorted(base.hours),
      weekdays: uniqueSorted(base.weekdays),
    };
  }
  return {
    from: patch.from !== undefined ? patch.from : base.from,
    to: patch.to !== undefined ? patch.to : base.to,
    hours: uniqueSorted(patch.hours !== undefined ? patch.hours : base.hours),
    weekdays: uniqueSorted(
      patch.weekdays !== undefined ? patch.weekdays : base.weekdays,
    ),
    dayType: patch.dayType !== undefined ? patch.dayType : base.dayType,
  };
}

export function describeFilters(filters: FilterState): string {
  const parts: string[] = [];
  parts.push(
    `rango ${filters.from ?? "inicio"} → ${filters.to ?? "fin"} (UTC, fin exclusivo)`,
  );
  parts.push(
    filters.hours.length
      ? `horas Bogotá: ${filters.hours.join(", ")}`
      : "horas: todas",
  );
  parts.push(
    filters.weekdays.length
      ? `días: ${filters.weekdays.map((day) => WEEKDAY_LABELS[day - 1]).join(", ")}`
      : "días: todos",
  );
  parts.push(
    `tipo de día: ${
      filters.dayType === "weekday"
        ? "entre semana"
        : filters.dayType === "weekend"
          ? "fin de semana"
          : "todos"
    }`,
  );
  return parts.join("; ");
}

export function matchesTimestamp(iso: IsoUtc, filters: FilterState): boolean {
  const timestamp = new Date(iso).getTime();
  if (filters.from !== null && timestamp < new Date(filters.from).getTime()) {
    return false;
  }
  if (filters.to !== null && timestamp >= new Date(filters.to).getTime()) {
    return false;
  }
  const parts = getBogotaParts(iso);
  if (filters.hours.length > 0 && !filters.hours.includes(parts.hour)) {
    return false;
  }
  if (filters.weekdays.length > 0 && !filters.weekdays.includes(parts.dayOfWeek)) {
    return false;
  }
  if (filters.dayType === "weekday" && parts.isWeekend) {
    return false;
  }
  if (filters.dayType === "weekend" && !parts.isWeekend) {
    return false;
  }
  return true;
}

export function filterPoints(
  points: MinutePoint[],
  filters: FilterState,
): MinutePoint[] {
  if (filters.from !== null && filters.to !== null && filters.from >= filters.to) {
    return [];
  }
  return points.filter((point) => matchesTimestamp(point.ts, filters));
}

/**
 * Reduces observed points while never combining points across a temporal gap.
 * One real null boundary point is retained between observed segments.
 */
export function downsampleSeries(
  points: MinutePoint[],
  maxPoints: number,
): { points: MinutePoint[]; downsampled: boolean } {
  const observedCount = points.reduce(
    (total, point) => total + (point.samples > 0 ? 1 : 0),
    0,
  );
  if (observedCount <= maxPoints) {
    return { points, downsampled: false };
  }

  const segments: { points: MinutePoint[]; startIndex: number; endIndex: number }[] = [];
  let current: MinutePoint[] = [];
  let currentStart = -1;
  let currentEnd = -1;
  for (let index = 0; index < points.length; index += 1) {
    const point = points[index];
    if (point.samples > 0) {
      if (current.length === 0) currentStart = index;
      current.push(point);
      currentEnd = index;
    } else if (current.length > 0) {
      segments.push({ points: current, startIndex: currentStart, endIndex: currentEnd });
      current = [];
    }
  }
  if (current.length > 0) {
    segments.push({ points: current, startIndex: currentStart, endIndex: currentEnd });
  }

  const separatorBudget = Math.min(segments.length - 1, Math.max(0, maxPoints - 1));
  const observedBudget = Math.max(
    segments.length,
    maxPoints - separatorBudget,
  );

  const result: MinutePoint[] = [];
  segments.forEach((segment, segmentIndex) => {
    const target = Math.max(
      1,
      Math.min(
        segment.points.length,
        Math.floor((segment.points.length / observedCount) * observedBudget),
      ),
    );
    const chunkSize = Math.max(1, Math.ceil(segment.points.length / target));
    for (let start = 0; start < segment.points.length; start += chunkSize) {
      const chunk = segment.points.slice(start, start + chunkSize);
      const samples = chunk.reduce((sum, point) => sum + point.samples, 0);
      const weighted = chunk.reduce(
        (sum, point) => sum + (point.avg ?? 0) * point.samples,
        0,
      );
      const lastObserved = chunk[chunk.length - 1];
      result.push({
        ts: chunk[0].ts,
        min: Math.min(...chunk.map((point) => point.min ?? Infinity)),
        avg: samples > 0 ? Number((weighted / samples).toFixed(6)) : null,
        max: Math.max(...chunk.map((point) => point.max ?? -Infinity)),
        last: lastObserved.last,
        samples,
      });
    }
    if (segmentIndex < segments.length - 1) {
      const nullIndex = segment.endIndex + 1;
      if (nullIndex < points.length && points[nullIndex].samples === 0) {
        result.push(points[nullIndex]);
      }
    }
  });

  return { points: result, downsampled: true };
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("es-CO", { maximumFractionDigits: 2 }).format(value);
}

export function formatBogota(iso: IsoUtc, includeDate = true): string {
  const parts = getBogotaParts(iso);
  const hour = String(parts.hour).padStart(2, "0");
  const minute = String(parts.minute).padStart(2, "0");
  return includeDate ? `${parts.date} ${hour}:${minute}` : `${hour}:${minute}`;
}

export function buildPatternRows(
  points: MinutePoint[],
  filters: FilterState,
  dimension: PatternDimension,
): PatternRow[] {
  const groups = new Map<
    string,
    { samples: number; minutes: number; weighted: number; min: number; max: number }
  >();

  for (const point of points) {
    if (point.samples === 0 || point.avg === null) continue;
    const parts = getBogotaParts(point.ts);
    const key =
      dimension === "hour"
        ? String(parts.hour)
        : dimension === "weekday"
          ? String(parts.dayOfWeek)
          : parts.isWeekend
            ? "weekend"
            : "weekday";
    const entry = groups.get(key) ?? {
      samples: 0,
      minutes: 0,
      weighted: 0,
      min: Infinity,
      max: -Infinity,
    };
    entry.samples += point.samples;
    entry.minutes += 1;
    entry.weighted += point.avg * point.samples;
    entry.min = Math.min(entry.min, point.min ?? point.avg);
    entry.max = Math.max(entry.max, point.max ?? point.avg);
    groups.set(key, entry);
  }

  void filters;
  return [...groups.entries()]
    .map(([key, entry]) => {
      const label =
        dimension === "hour"
          ? `${key.padStart(2, "0")}:00`
          : dimension === "weekday"
            ? WEEKDAY_LABELS[Number(key) - 1]
            : key === "weekend"
              ? "Fin de semana"
              : "Entre semana";
      return {
        key,
        label,
        average: Number((entry.weighted / entry.samples).toFixed(2)),
        samples: entry.samples,
        observedMinutes: entry.minutes,
        min: entry.min,
        max: entry.max,
      };
    })
    .sort((left, right) =>
      dimension === "hour" || dimension === "weekday"
        ? Number(left.key) - Number(right.key)
        : left.key.localeCompare(right.key),
    );
}

export function filterAnomalies(
  anomalies: Anomaly[],
  filters: FilterState,
  options: { kind?: Anomaly["kind"]; limit?: number } = {},
): { total: number; items: Anomaly[] } {
  const filtered = anomalies.filter(
    (anomaly) =>
      (!options.kind || anomaly.kind === options.kind) &&
      matchesTimestamp(anomaly.startTs, filters),
  );
  const sorted = [...filtered].sort(
    (left, right) =>
      right.severity - left.severity || left.startTs.localeCompare(right.startTs),
  );
  const limit = Math.max(1, Math.min(options.limit ?? 5, 20));
  return { total: filtered.length, items: sorted.slice(0, limit) };
}
