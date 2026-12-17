export type IsoUtc = string;

export type DayType = "all" | "weekday" | "weekend";

export interface FilterState {
  from: IsoUtc | null;
  to: IsoUtc | null;
  hours: number[];
  weekdays: number[];
  dayType: DayType;
}

export interface MinutePoint {
  ts: IsoUtc;
  min: number | null;
  avg: number | null;
  max: number | null;
  last: number | null;
  samples: number;
}

export interface SeriesArtifact {
  schemaVersion: 1;
  metric: string;
  plotName: string;
  timezone: "America/Bogota";
  bucketSeconds: 60;
  from: IsoUtc;
  to: IsoUtc;
  points: MinutePoint[];
}

export interface SeriesResult {
  points: MinutePoint[];
  effectiveFilters: FilterState;
  bucketSeconds: number;
  sourcePointCount: number;
  downsampled: boolean;
}

export interface KpiResult {
  effectiveFilters: FilterState;
  samples: number;
  observedMinutes: number;
  average: number | null;
  latest: { ts: IsoUtc; value: number } | null;
  minimum: { ts: IsoUtc; value: number } | null;
  maximum: { ts: IsoUtc; value: number } | null;
}

export interface DailySummary {
  date: string;
  dayOfWeek: number;
  isWeekend: boolean;
  samples: number;
  observedMinutes: number;
  coverageRatio: number | null;
  average: number | null;
  min: number | null;
  max: number | null;
  last: number | null;
  lastTs: IsoUtc | null;
  anomalyCount: number;
}

export interface DailySummariesArtifact {
  schemaVersion: 1;
  timezone: "America/Bogota";
  days: DailySummary[];
}

export interface Anomaly {
  id: string;
  startTs: IsoUtc;
  endTs: IsoUtc;
  kind: "drop_rebound" | "single";
  drop: number;
  rebound: number | null;
  netChange: number;
  severity: number;
  memberCount: number;
}

export interface AnomaliesArtifact {
  schemaVersion: 1;
  method: "iqr_3x" | "percentile_0.5_99.5_fallback";
  fallbackReason: string | null;
  anomalies: Anomaly[];
}

export interface QualityReport {
  schemaVersion: 1;
  files: {
    total: number;
    uniqueSha256: number;
    duplicateFiles: number;
    duplicateGroups: { sha256: string; files: string[] }[];
  };
  schema: {
    expectedMetric: string;
    metrics: string[];
    plotNames: string[];
    timezoneLabels: string[];
    valuePrefixes: string[];
    valueSuffixes: string[];
    unexpectedColumnCounts: { file: string; columns: number }[];
  };
  rows: {
    rawCells: number;
    valid: number;
    rejected: number;
    emptyValues: number;
    invalidValues: number;
    negativeValues: number;
    overlapDuplicatesRemoved: number;
    conflictingObservationsExcluded: number;
  };
  conflicts: {
    count: number;
    examples: { ts: IsoUtc; values: number[]; files: string[] }[];
  };
  gaps: {
    count: number;
    totalMissingSeconds: number;
    longestSeconds: number;
    items: { startTs: IsoUtc; endTs: IsoUtc; gapSec: number }[];
  };
  coverage: {
    expectedSlots: number;
    observedSlots: number;
    ratio: number | null;
  };
  anomalyDetection: {
    method: "iqr_3x" | "percentile_0.5_99.5_fallback";
    fallbackReason: string | null;
    validDeltas: number;
    rawCount: number;
    groupedCount: number;
    dropReboundPairs: number;
  };
}

export interface PatternRow {
  key: string;
  label: string;
  average: number | null;
  samples: number;
  observedMinutes: number;
  min: number | null;
  max: number | null;
}

export type PatternDimension = "hour" | "weekday" | "day_type";

export interface PatternsResult {
  effectiveFilters: FilterState;
  dimension: PatternDimension;
  rows: PatternRow[];
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatRequest {
  messages: ChatMessage[];
  filters: FilterState;
}

export interface ChatResponse {
  message: string;
  provider: "groq" | "gemini";
  model: string;
  action?: {
    type: "applyDashboardFilter";
    patch: Partial<FilterState>;
  };
  toolRuns: { name: string; durationMs: number; resultCount?: number }[];
  warnings?: string[];
}

export interface ChatErrorResponse {
  error: { code: string; message: string };
}

export interface DashboardData {
  seriesMeta: {
    metric: string;
    plotName: string;
    timezone: "America/Bogota";
    bucketSeconds: 60;
    from: IsoUtc;
    to: IsoUtc;
  };
  points: MinutePoint[];
  anomalies: Anomaly[];
  anomaliesMeta: {
    method: AnomaliesArtifact["method"];
    fallbackReason: string | null;
  };
  days: DailySummary[];
  quality: QualityReport;
}
