"use client";

import { formatBogota, formatNumber } from "@/lib/filters";
import type { Anomaly } from "@/types";

export function AnomalyList({
  total,
  items,
}: {
  total: number;
  items: Anomaly[];
}) {
  return (
    <section
      aria-labelledby="anomalies-title"
      className="flex flex-col rounded-xl border border-[var(--rappi-line)] bg-[var(--rappi-surface)] p-4 sm:p-5 xl:col-span-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2
            id="anomalies-title"
            className="text-base font-bold text-[var(--rappi-ink)]"
          >
            Saltos atípicos
          </h2>
          <p className="mt-1 text-sm text-[var(--rappi-muted)]">
            Ranking por severidad; pares caída/rebote agrupados.
          </p>
        </div>
        <span className="shrink-0 rounded-full bg-[var(--rappi-orange)] px-2.5 py-1 text-xs font-semibold text-white">
          {total.toLocaleString("es-CO")}
        </span>
      </div>

      {total > items.length && items.length > 0 && (
        <p className="mt-2 text-[11px] text-[var(--rappi-muted-soft)]">
          Mostrando los {items.length} saltos más severos de {total.toLocaleString("es-CO")}.
        </p>
      )}

      <ol className="botti-scroll mt-3 max-h-[460px] divide-y divide-[var(--rappi-line)] overflow-y-auto pr-1">
        {items.map((anomaly) => (
          <li
            key={anomaly.id}
            className={`py-3 pl-3 first:pt-1 ${
              anomaly.kind === "drop_rebound"
                ? "border-l-2 border-[var(--rappi-orange)]"
                : "border-l-2 border-[var(--rappi-line-strong)]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  anomaly.kind === "drop_rebound"
                    ? "bg-[var(--rappi-orange-soft)] text-[var(--rappi-orange-dark)]"
                    : "bg-[var(--rappi-panel)] text-[var(--rappi-muted)]"
                }`}
              >
                {anomaly.kind === "drop_rebound"
                  ? "Par caída / rebote"
                  : "Salto simple"}
              </span>
              <span className="font-mono text-[11px] tabular-nums text-[var(--rappi-muted)]">
                {formatBogota(anomaly.startTs)}
              </span>
            </div>
            <dl className="mt-2 grid grid-cols-3 gap-2 tabular-nums">
              <div>
                <dt className="text-[11px] text-[var(--rappi-muted-soft)]">
                  Caída
                </dt>
                <dd className="font-mono text-xs font-semibold text-[var(--rappi-ink)]">
                  {anomaly.drop !== 0 ? formatNumber(anomaly.drop) : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--rappi-muted-soft)]">
                  Rebote
                </dt>
                <dd className="font-mono text-xs font-semibold text-[var(--rappi-ink)]">
                  {anomaly.rebound !== null
                    ? formatNumber(anomaly.rebound)
                    : "—"}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-[var(--rappi-muted-soft)]">
                  Cambio neto
                </dt>
                <dd className="font-mono text-xs font-semibold text-[var(--rappi-ink)]">
                  {formatNumber(anomaly.netChange)}
                </dd>
              </div>
            </dl>
          </li>
        ))}
        {items.length === 0 && (
          <li className="py-8 text-center text-sm text-[var(--rappi-muted)]">
            No hay anomalías para los filtros seleccionados.
          </li>
        )}
      </ol>
      <p className="mt-auto border-t border-[var(--rappi-line)] pt-3 text-[11px] leading-5 text-[var(--rappi-muted-soft)]">
        Señal estadística exploratoria (IQR 3× sobre deltas sin huecos). No
        confirma incidentes ni causas.
      </p>
    </section>
  );
}
