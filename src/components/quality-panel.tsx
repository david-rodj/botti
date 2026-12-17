"use client";

import { formatBogota, formatNumber } from "@/lib/filters";
import type { AnomaliesArtifact, DailySummary, QualityReport } from "@/types";

export function QualityPanel({
  quality,
  anomaliesMeta,
  days,
}: {
  quality: QualityReport;
  anomaliesMeta: {
    method: AnomaliesArtifact["method"];
    fallbackReason: string | null;
  };
  days: DailySummary[];
}) {
  const duplicateGroups = quality.files.duplicateGroups;
  const topGaps = quality.gaps.items.slice(0, 5);
  const coverage =
    quality.coverage.ratio === null
      ? "—"
      : `${(quality.coverage.ratio * 100).toFixed(2)}%`;

  return (
    <section
      aria-labelledby="quality-title"
      className="rounded-xl border border-[var(--rappi-line)] bg-[var(--rappi-surface)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-4 sm:px-5">
        <div>
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-4 w-1 rounded-full bg-[var(--rappi-orange)]"
            />
            <h2
              id="quality-title"
              className="text-base font-bold text-[var(--rappi-ink)]"
            >
              Calidad de datos y alcance
            </h2>
          </div>
          <p className="mt-1 text-sm text-[var(--rappi-muted)]">
            Auditoría del ETL sobre los CSV entregados: inventario, limpieza,
            cobertura y método estadístico.
          </p>
        </div>
        <span className="rounded-full bg-[var(--rappi-ink)] px-2.5 py-1 text-[11px] font-medium text-white">
          {quality.files.uniqueSha256} archivos únicos por SHA-256
        </span>
      </div>

      <div className="px-4 sm:px-5">
        <div className="rounded-lg border border-l-4 border-[var(--rappi-orange-line)] border-l-[var(--rappi-orange)] bg-[var(--rappi-orange-soft)] px-4 py-3 text-xs leading-5 text-[var(--rappi-ink-soft)]">
          <span className="font-semibold text-[var(--rappi-orange-dark)]">
            Alcance de la métrica.{" "}
          </span>
          <span className="font-medium">synthetic_monitoring_visible_stores</span>{" "}
          es un conteo sintético/agregado de tiendas visibles: no permite
          calcular porcentaje de tiendas online, uptime ni atribuir causas. Un
          hueco es ausencia de observaciones, no un incidente confirmado.
        </div>
      </div>

      <div className="mt-4 px-4 sm:px-5">
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-[var(--rappi-line)] bg-[var(--rappi-line)] sm:grid-cols-4 xl:grid-cols-8">
          <MetricCell
            label="CSV recibidos"
            value={quality.files.total.toLocaleString("es-CO")}
          />
          <MetricCell
            label="Duplicados exactos"
            value={quality.files.duplicateFiles.toLocaleString("es-CO")}
          />
          <MetricCell
            label="Celdas válidas"
            value={quality.rows.valid.toLocaleString("es-CO")}
          />
          <MetricCell
            label="Overlaps quitados"
            value={quality.rows.overlapDuplicatesRemoved.toLocaleString("es-CO")}
          />
          <MetricCell
            label="Conflictos"
            value={quality.conflicts.count.toLocaleString("es-CO")}
          />
          <MetricCell
            label="Gaps temporales"
            value={quality.gaps.count.toLocaleString("es-CO")}
          />
          <MetricCell label="Cobertura observada" value={coverage} />
          <MetricCell
            label="Anomalías agrupadas"
            value={quality.anomalyDetection.groupedCount.toLocaleString("es-CO")}
          />
        </div>
      </div>

      <div className="mt-4 grid gap-px border-t border-[var(--rappi-line)] bg-[var(--rappi-line)] lg:grid-cols-3">
        <div className="bg-[var(--rappi-surface)] px-4 py-4 sm:px-5">
          <h3 className="text-sm font-bold text-[var(--rappi-ink)]">
            Duplicados binarios
          </h3>
          <p className="mt-1 text-xs text-[var(--rappi-muted)]">
            Idénticos por SHA-256; nunca deduplicados por tamaño.
          </p>
          <ul className="mt-3 space-y-2 text-xs text-[var(--rappi-ink-soft)]">
            {duplicateGroups.map((group) => (
              <li key={group.sha256} className="break-words">
                <span className="font-mono text-[11px] text-[var(--rappi-orange-dark)]">
                  {group.sha256.slice(0, 10)}
                </span>{" "}
                {group.files.join(" = ")}
              </li>
            ))}
            {duplicateGroups.length === 0 && (
              <li className="text-[var(--rappi-muted)]">Sin duplicados.</li>
            )}
          </ul>
        </div>

        <div className="bg-[var(--rappi-surface)] px-4 py-4 sm:px-5">
          <h3 className="text-sm font-bold text-[var(--rappi-ink)]">
            Huecos más largos
          </h3>
          <p className="mt-1 text-xs text-[var(--rappi-muted)]">
            {formatNumber(quality.gaps.totalMissingSeconds)} s sin cobertura en
            total.
          </p>
          <ul className="mt-3 space-y-2.5 text-xs text-[var(--rappi-ink-soft)]">
            {topGaps.map((gap) => (
              <li
                key={`${gap.startTs}-${gap.endTs}`}
                className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5"
              >
                <span className="font-mono text-[11px] text-[var(--rappi-muted)]">
                  {formatBogota(gap.startTs)} → {formatBogota(gap.endTs)}
                </span>
                <span className="font-mono text-xs font-semibold text-[var(--rappi-ink)]">
                  {formatNumber(gap.gapSec / 3600)} h
                </span>
              </li>
            ))}
            {topGaps.length === 0 && (
              <li className="text-[var(--rappi-muted)]">
                Sin huecos mayores a 30 s.
              </li>
            )}
          </ul>
        </div>

        <div className="bg-[var(--rappi-surface)] px-4 py-4 sm:px-5">
          <h3 className="text-sm font-bold text-[var(--rappi-ink)]">
            Método de anomalías
          </h3>
          <p className="mt-1 text-xs leading-5 text-[var(--rappi-muted)]">
            IQR 3× sobre deltas entre observaciones consecutivas sin huecos;
            pares caída/rebote agrupados entre 240 y 360 s.
          </p>
          <dl className="mt-3 text-xs">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--rappi-line)] py-1.5">
              <dt className="text-[var(--rappi-muted)]">Método</dt>
              <dd className="rounded bg-[var(--rappi-orange-soft)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--rappi-orange-dark)]">
                {anomaliesMeta.method}
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-[var(--rappi-line)] py-1.5">
              <dt className="text-[var(--rappi-muted)]">Deltas válidos</dt>
              <dd className="font-mono text-[var(--rappi-ink)]">
                {quality.anomalyDetection.validDeltas.toLocaleString("es-CO")}
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-b border-[var(--rappi-line)] py-1.5">
              <dt className="text-[var(--rappi-muted)]">Pares caída/rebote</dt>
              <dd className="font-mono text-[var(--rappi-ink)]">
                {quality.anomalyDetection.dropReboundPairs.toLocaleString("es-CO")}
              </dd>
            </div>
            <div className="flex justify-between gap-2 py-1.5">
              <dt className="text-[var(--rappi-muted)]">Días con datos</dt>
              <dd className="font-mono text-[var(--rappi-ink)]">{days.length}</dd>
            </div>
          </dl>
          {anomaliesMeta.fallbackReason && (
            <p className="mt-2 text-xs text-[var(--rappi-orange-dark)]">
              {anomaliesMeta.fallbackReason}
            </p>
          )}
          <p className="mt-3 text-[11px] leading-5 text-[var(--rappi-muted-soft)]">
            El conteo es alto porque la serie agregada tiene saltos de gran
            magnitud; la UI y el chat muestran el total y un ranking acotado. Son
            señal estadística exploratoria, no incidentes verificados.
          </p>
        </div>
      </div>
    </section>
  );
}

function MetricCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-[var(--rappi-surface)] px-3.5 py-3">
      <p className="text-[11px] text-[var(--rappi-muted)]">{label}</p>
      <p className="mt-1 font-mono text-base font-semibold tabular-nums text-[var(--rappi-ink)] sm:text-lg">
        {value}
      </p>
    </div>
  );
}
