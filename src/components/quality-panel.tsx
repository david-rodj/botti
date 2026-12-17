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
    <section aria-labelledby="quality-title" className="rounded-2xl border border-[#dbe2df] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="quality-title" className="text-base font-semibold text-[#0f1b1a]">
            Calidad de datos y alcance
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-[#5c6b68]">
            Medido por el ETL sobre los CSV entregados. La métrica{" "}
            <span className="font-medium text-[#1d2b29]">
              synthetic_monitoring_visible_stores
            </span>{" "}
            es un conteo sintético/agregado: no permite calcular porcentaje de tiendas
            online, uptime ni atribuir causas. Un hueco es ausencia de observaciones,
            no un incidente confirmado.
          </p>
        </div>
        <span className="rounded-full bg-[#eef6f3] px-3 py-1 text-xs font-medium text-[#0e7c66]">
          {quality.files.uniqueSha256} archivos únicos por SHA-256
        </span>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
        <MetricCell label="CSV recibidos" value={quality.files.total.toLocaleString("es-CO")} />
        <MetricCell label="Duplicados exactos" value={quality.files.duplicateFiles.toLocaleString("es-CO")} />
        <MetricCell label="Celdas válidas" value={quality.rows.valid.toLocaleString("es-CO")} />
        <MetricCell label="Overlaps quitados" value={quality.rows.overlapDuplicatesRemoved.toLocaleString("es-CO")} />
        <MetricCell label="Conflictos" value={quality.conflicts.count.toLocaleString("es-CO")} />
        <MetricCell label="Gaps temporales" value={quality.gaps.count.toLocaleString("es-CO")} />
        <MetricCell label="Cobertura observada" value={coverage} />
        <MetricCell
          label="Anomalías agrupadas"
          value={quality.anomalyDetection.groupedCount.toLocaleString("es-CO")}
        />
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl bg-[#f8faf9] p-4">
          <h3 className="text-sm font-semibold text-[#0f1b1a]">Duplicados binarios</h3>
          <p className="mt-1 text-xs text-[#5c6b68]">
            Idénticos por SHA-256, nunca deduplicados por tamaño.
          </p>
          <ul className="mt-3 space-y-2 text-xs text-[#1d2b29]">
            {duplicateGroups.map((group) => (
              <li key={group.sha256}>
                <span className="font-mono text-[#5c6b68]">{group.sha256.slice(0, 10)}</span>{" "}
                {group.files.join(" = ")}
              </li>
            ))}
            {duplicateGroups.length === 0 && <li className="text-[#5c6b68]">Sin duplicados.</li>}
          </ul>
        </div>

        <div className="rounded-xl bg-[#f8faf9] p-4">
          <h3 className="text-sm font-semibold text-[#0f1b1a]">Huecos más largos</h3>
          <p className="mt-1 text-xs text-[#5c6b68]">
            {formatNumber(quality.gaps.totalMissingSeconds)} s sin cobertura en total.
          </p>
          <ul className="mt-3 space-y-2 text-xs text-[#1d2b29]">
            {topGaps.map((gap) => (
              <li key={`${gap.startTs}-${gap.endTs}`}>
                <span className="font-mono text-[#5c6b68]">
                  {formatBogota(gap.startTs)} → {formatBogota(gap.endTs)}
                </span>{" "}
                <span className="font-medium">{formatNumber(gap.gapSec / 3600)} h</span>
              </li>
            ))}
            {topGaps.length === 0 && <li className="text-[#5c6b68]">Sin huecos mayores a 30 s.</li>}
          </ul>
        </div>

        <div className="rounded-xl bg-[#f8faf9] p-4">
          <h3 className="text-sm font-semibold text-[#0f1b1a]">Método de anomalías</h3>
          <p className="mt-1 text-xs text-[#5c6b68]">
            Regla IQR 3× sobre delta entre observaciones consecutivas sin huecos; pares
            caída/rebote agrupados entre 240 y 360 s.
          </p>
          <dl className="mt-3 space-y-1.5 text-xs text-[#1d2b29]">
            <div className="flex justify-between gap-2">
              <dt className="text-[#5c6b68]">Método</dt>
              <dd className="font-mono">{anomaliesMeta.method}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#5c6b68]">Deltas válidos</dt>
              <dd>{quality.anomalyDetection.validDeltas.toLocaleString("es-CO")}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#5c6b68]">Pares caída/rebote</dt>
              <dd>{quality.anomalyDetection.dropReboundPairs.toLocaleString("es-CO")}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-[#5c6b68]">Días con datos</dt>
              <dd>{days.length}</dd>
            </div>
          </dl>
          {anomaliesMeta.fallbackReason && (
            <p className="mt-2 text-xs text-[#9a3412]">{anomaliesMeta.fallbackReason}</p>
          )}
          <p className="mt-3 text-xs text-[#5c6b68]">
            El conteo es alto porque la serie agregada tiene saltos de gran magnitud; la
            UI y el chat muestran el total y solo un ranking acotado. Son señal estadística
            exploratoria, no incidentes verificados.
          </p>
        </div>
      </div>
    </section>
  );
}

function MetricCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-[#e5ebe8] bg-[#fbfcfc] px-3 py-3">
      <p className="text-[11px] text-[#6b7a77]">{label}</p>
      <p className="mt-1 font-mono text-base font-semibold tabular-nums text-[#0f1b1a]">
        {value}
      </p>
    </div>
  );
}
