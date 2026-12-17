"use client";

import { formatBogota, formatNumber } from "@/lib/filters";
import type { KpiResult } from "@/types";

export function KpiStrip({ kpis }: { kpis: KpiResult }) {
  return (
    <section
      aria-label="Indicadores clave"
      className="overflow-hidden rounded-xl border border-[var(--rappi-line)] bg-[var(--rappi-surface)]"
    >
      <div className="grid grid-cols-2 xl:grid-cols-4">
        <KpiCell
          label="Último valor"
          value={formatNumber(kpis.latest?.value)}
          detail={
            kpis.latest
              ? formatBogota(kpis.latest.ts)
              : "Sin observaciones en el rango"
          }
          accent
          className="border-b border-r xl:border-b-0"
        />
        <KpiCell
          label="Promedio ponderado"
          value={formatNumber(kpis.average)}
          detail={`${kpis.samples.toLocaleString("es-CO")} muestras · ${kpis.observedMinutes.toLocaleString("es-CO")} minutos observados`}
          className="border-b xl:border-b-0 xl:border-r"
        />
        <KpiCell
          label="Mínimo"
          value={formatNumber(kpis.minimum?.value)}
          detail={kpis.minimum ? formatBogota(kpis.minimum.ts) : "—"}
          className="border-r"
        />
        <KpiCell
          label="Máximo"
          value={formatNumber(kpis.maximum?.value)}
          detail={kpis.maximum ? formatBogota(kpis.maximum.ts) : "—"}
        />
      </div>
    </section>
  );
}

function KpiCell({
  label,
  value,
  detail,
  accent = false,
  className = "",
}: {
  label: string;
  value: string;
  detail: string;
  accent?: boolean;
  className?: string;
}) {
  return (
    <div
      className={`border-[var(--rappi-line)] p-4 sm:p-5 ${
        accent
          ? "bg-[var(--rappi-orange)] text-white"
          : "bg-[var(--rappi-surface)] text-[var(--rappi-ink)]"
      } ${className}`}
    >
      <p
        className={`text-xs font-medium ${
          accent ? "text-white/85" : "text-[var(--rappi-muted)]"
        }`}
      >
        {label}
      </p>
      <p
        className={`mt-1.5 break-words font-mono text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl ${
          accent ? "text-white" : "text-[var(--rappi-ink)]"
        }`}
      >
        {value}
      </p>
      <p
        className={`mt-1.5 text-[11px] ${
          accent ? "text-white/80" : "text-[var(--rappi-muted-soft)]"
        }`}
      >
        {detail}
      </p>
    </div>
  );
}
