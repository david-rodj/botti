import {
  allMinutePoints,
  anomaliesArtifact,
  dailySummariesArtifact,
  qualityReport,
  seriesArtifact,
} from "@/lib/data";
import {
  DEFAULT_FILTERS,
  mergeFilters,
} from "@/lib/filters";
import { getAnomalies, getKpis, getPatterns, getSeries } from "@/lib/metrics";
import type {
  DashboardData,
  FilterState,
  PatternDimension,
  PatternsResult,
  SeriesResult,
} from "@/types";

export const dashboardData: DashboardData = {
  seriesMeta: {
    metric: seriesArtifact.metric,
    plotName: seriesArtifact.plotName,
    timezone: seriesArtifact.timezone,
    bucketSeconds: seriesArtifact.bucketSeconds,
    from: seriesArtifact.from,
    to: seriesArtifact.to,
  },
  points: allMinutePoints,
  anomalies: anomaliesArtifact.anomalies,
  anomaliesMeta: {
    method: anomaliesArtifact.method,
    fallbackReason: anomaliesArtifact.fallbackReason,
  },
  days: dailySummariesArtifact.days,
  quality: qualityReport,
};

export function queryKpis(filters?: Partial<FilterState>) {
  return getKpis(allMinutePoints, mergeFilters(DEFAULT_FILTERS, filters));
}

export function querySeries(
  filters?: Partial<FilterState>,
  options: { maxPoints?: number } = {},
): SeriesResult {
  return getSeries(
    allMinutePoints,
    mergeFilters(DEFAULT_FILTERS, filters),
    options,
  );
}

export function queryPatterns(
  filters?: Partial<FilterState>,
  dimension: PatternDimension = "hour",
): PatternsResult {
  return getPatterns(
    allMinutePoints,
    mergeFilters(DEFAULT_FILTERS, filters),
    dimension,
  );
}

export function queryAnomalies(
  filters?: Partial<FilterState>,
  options: { kind?: "drop_rebound" | "single"; limit?: number } = {},
) {
  return getAnomalies(
    anomaliesArtifact.anomalies,
    anomaliesArtifact.method,
    mergeFilters(DEFAULT_FILTERS, filters),
    options,
  );
}

export function getAvailableRange() {
  return { from: seriesArtifact.from, to: seriesArtifact.to };
}
