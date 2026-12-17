import availability1mJson from "@/data/generated/availability_1m.json";
import anomaliesJson from "@/data/generated/anomalies.json";
import dailySummariesJson from "@/data/generated/daily_summaries.json";
import qualityJson from "@/data/generated/quality.json";
import type {
  AnomaliesArtifact,
  DailySummariesArtifact,
  QualityReport,
  SeriesArtifact,
} from "@/types";

export const seriesArtifact = availability1mJson as unknown as SeriesArtifact;
export const anomaliesArtifact = anomaliesJson as unknown as AnomaliesArtifact;
export const dailySummariesArtifact =
  dailySummariesJson as unknown as DailySummariesArtifact;
export const qualityReport = qualityJson as unknown as QualityReport;

export const allMinutePoints = seriesArtifact.points;
