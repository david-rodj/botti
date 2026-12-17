import {
  DEFAULT_FILTERS,
  buildPatternRows,
  downsampleSeries,
  filterAnomalies,
  filterPoints,
  mergeFilters,
} from "@/lib/filters";
import type {
  AnomaliesArtifact,
  Anomaly,
  FilterState,
  KpiResult,
  MinutePoint,
  PatternsResult,
  PatternDimension,
  SeriesResult,
} from "@/types";

export function getKpis(
  points: MinutePoint[],
  filtersInput: FilterState = DEFAULT_FILTERS,
): KpiResult {
  const filters = mergeFilters(filtersInput);
  const selected = filterPoints(points, filters).filter(
    (point): point is MinutePoint & { avg: number } =>
      point.samples > 0 && point.avg !== null,
  );

  let samples = 0;
  let weighted = 0;
  let observedMinutes = 0;
  let latest: KpiResult["latest"] = null;
  let minimum: KpiResult["minimum"] = null;
  let maximum: KpiResult["maximum"] = null;

  for (const point of selected) {
    samples += point.samples;
    weighted += point.avg * point.samples;
    observedMinutes += 1;
    latest = { ts: point.ts, value: point.last ?? point.avg };
    if (point.min !== null && (!minimum || point.min < minimum.value)) {
      minimum = { ts: point.ts, value: point.min };
    }
    if (point.max !== null && (!maximum || point.max > maximum.value)) {
      maximum = { ts: point.ts, value: point.max };
    }
  }

  return {
    effectiveFilters: filters,
    samples,
    observedMinutes,
    average: samples > 0 ? Number((weighted / samples).toFixed(2)) : null,
    latest,
    minimum,
    maximum,
  };
}

export function getSeries(
  points: MinutePoint[],
  filtersInput: FilterState = DEFAULT_FILTERS,
  options: { maxPoints?: number } = {},
): SeriesResult {
  const filters = mergeFilters(filtersInput);
  const source = filterPoints(points, filters);
  const maxPoints = Math.max(8, Math.min(options.maxPoints ?? 96, 600));
  const reduced = downsampleSeries(source, maxPoints);
  return {
    points: reduced.points,
    effectiveFilters: filters,
    bucketSeconds: 60,
    sourcePointCount: source.length,
    downsampled: reduced.downsampled,
  };
}

export function getPatterns(
  points: MinutePoint[],
  filtersInput: FilterState = DEFAULT_FILTERS,
  dimension: PatternDimension = "hour",
): PatternsResult {
  const filters = mergeFilters(filtersInput);
  const filtered = filterPoints(points, filters);
  return {
    effectiveFilters: filters,
    dimension,
    rows: buildPatternRows(filtered, filters, dimension),
  };
}

export function getAnomalies(
  anomalies: Anomaly[],
  method: AnomaliesArtifact["method"],
  filtersInput: FilterState = DEFAULT_FILTERS,
  options: { kind?: Anomaly["kind"]; limit?: number } = {},
) {
  const filters = mergeFilters(filtersInput);
  const result = filterAnomalies(anomalies, filters, options);
  return {
    effectiveFilters: filters,
    method,
    total: result.total,
    items: result.items,
  };
}
