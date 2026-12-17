"use client";

import { useMemo, useState } from "react";
import { AnomalyList } from "@/components/anomaly-list";
import { ChatPanel } from "@/components/chat-panel";
import { DataTable } from "@/components/data-table";
import { FilterPanel } from "@/components/filter-panel";
import { KpiStrip } from "@/components/kpi-strip";
import { MetricChart, PatternBars } from "@/components/metric-chart";
import { QualityPanel } from "@/components/quality-panel";
import { DEFAULT_FILTERS, filterPoints } from "@/lib/filters";
import { getAnomalies, getKpis, getPatterns, getSeries } from "@/lib/metrics";
import type { DashboardData, FilterState } from "@/types";

function formatHeroRange(fromIso: string, toExclusiveIso: string): string {
  const end = new Date(new Date(toExclusiveIso).getTime() - 60_000);
  const dateFormatter = new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    timeZone: "America/Bogota",
  });
  const yearFormatter = new Intl.DateTimeFormat("es-CO", {
    year: "numeric",
    timeZone: "America/Bogota",
  });
  return `${dateFormatter.format(new Date(fromIso))} – ${dateFormatter.format(end)} ${yearFormatter.format(end)}`;
}

export function Dashboard({ data }: { data: DashboardData }) {
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);

  const filteredPoints = useMemo(
    () => filterPoints(data.points, filters),
    [data.points, filters],
  );
  const kpis = useMemo(
    () => getKpis(data.points, filters),
    [data.points, filters],
  );
  const series = useMemo(
    () => getSeries(data.points, filters, { maxPoints: 600 }),
    [data.points, filters],
  );
  const hourly = useMemo(
    () => getPatterns(data.points, filters, "hour"),
    [data.points, filters],
  );
  const weekday = useMemo(
    () => getPatterns(data.points, filters, "weekday"),
    [data.points, filters],
  );
  const anomalies = useMemo(
    () =>
      getAnomalies(data.anomalies, data.anomaliesMeta.method, filters, {
        limit: 20,
      }),
    [data.anomalies, data.anomaliesMeta.method, filters],
  );

  const heroRange = formatHeroRange(
    data.seriesMeta.from,
    data.seriesMeta.to,
  );

  return (
    <div className="min-h-screen bg-[var(--rappi-canvas)] text-[var(--rappi-ink)]">
      <header className="border-t-4 border-[var(--rappi-orange)] bg-[var(--rappi-ink)] text-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="grid h-10 w-10 place-items-center rounded-lg bg-[var(--rappi-orange)] text-2xl font-black leading-none text-white"
            >
              b
            </span>
            <div>
              <p className="text-xl font-extrabold leading-none tracking-tight">
                botti
              </p>
              <p className="mt-1 text-xs text-white/60">
                Panel de disponibilidad
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-white/85">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-[var(--rappi-orange)]"
              />
              Datos locales · sin BD externa
            </span>
            <span className="hidden rounded-full border border-white/15 px-3 py-1.5 font-mono text-white/80 sm:inline">
              {data.seriesMeta.metric}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <section className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] xl:items-end">
          <div>
            <p className="text-sm font-semibold text-[var(--rappi-orange-dark)]">
              Monitoreo sintético · {heroRange} · America/Bogota
            </p>
            <h1 className="mt-2 max-w-3xl text-4xl font-black leading-[1.04] tracking-[-0.035em] text-[var(--rappi-ink)] sm:text-5xl">
              Disponibilidad visible,
              <span className="block text-[var(--rappi-orange)]">
                minuto a minuto.
              </span>
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[var(--rappi-muted)]">
              Explora la serie agregada de tiendas visibles, detecta saltos
              atípicos y conversa con{" "}
              <span className="font-semibold text-[var(--rappi-ink)]">botti</span>{" "}
              usando los mismos filtros. Cada cifra se calcula en TypeScript; el
              modelo solo redacta.
            </p>
          </div>

          <dl className="grid grid-cols-3 border-y border-[var(--rappi-line)] py-4 xl:border-y-0 xl:border-l xl:py-1 xl:pl-6">
            <div className="px-1">
              <dt className="text-[11px] font-medium text-[var(--rappi-muted)]">
                Archivos únicos
              </dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-[var(--rappi-ink)] sm:text-2xl">
                {data.quality.files.uniqueSha256.toLocaleString("es-CO")}
              </dd>
            </div>
            <div className="border-l border-[var(--rappi-line)] px-3">
              <dt className="text-[11px] font-medium text-[var(--rappi-muted)]">
                Muestras válidas
              </dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-[var(--rappi-ink)] sm:text-2xl">
                {data.quality.rows.valid.toLocaleString("es-CO")}
              </dd>
            </div>
            <div className="border-l border-[var(--rappi-line)] px-3">
              <dt className="text-[11px] font-medium text-[var(--rappi-muted)]">
                Anomalías agrupadas
              </dt>
              <dd className="mt-1 font-mono text-xl font-semibold tabular-nums text-[var(--rappi-ink)] sm:text-2xl">
                {data.quality.anomalyDetection.groupedCount.toLocaleString("es-CO")}
              </dd>
            </div>
          </dl>
        </section>

        <FilterPanel
          filters={filters}
          onChange={setFilters}
          range={{ from: data.seriesMeta.from, to: data.seriesMeta.to }}
        />

        <KpiStrip kpis={kpis} />

        <div className="grid gap-5 xl:grid-cols-12">
          <section
            aria-labelledby="series-title"
            className="rounded-xl border border-[var(--rappi-line)] bg-[var(--rappi-surface)] p-4 sm:p-5 xl:col-span-8"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2
                  id="series-title"
                  className="text-base font-bold text-[var(--rappi-ink)]"
                >
                  Disponibilidad promedio por minuto
                </h2>
                <p className="mt-1 text-sm text-[var(--rappi-muted)]">
                  Promedio de las observaciones de cada minuto en tiendas
                  visibles (métrica sintética agregada).
                </p>
              </div>
              <span className="rounded-full border border-[var(--rappi-orange-line)] bg-[var(--rappi-orange-soft)] px-2.5 py-1 text-xs font-medium text-[var(--rappi-orange-dark)]">
                Bogotá GMT-5
              </span>
            </div>
            <div className="mt-4">
              <MetricChart
                points={series.points}
                downsampled={series.downsampled}
                sourcePointCount={series.sourcePointCount}
              />
            </div>
          </section>

          <AnomalyList total={anomalies.total} items={anomalies.items} />
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <section
            aria-labelledby="hourly-title"
            className="rounded-xl border border-[var(--rappi-line)] bg-[var(--rappi-surface)] p-4 sm:p-5"
          >
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="h-4 w-1 rounded-full bg-[var(--rappi-orange)]"
              />
              <h2
                id="hourly-title"
                className="text-base font-bold text-[var(--rappi-ink)]"
              >
                Patrón por hora
              </h2>
            </div>
            <p className="mt-1 text-sm text-[var(--rappi-muted)]">
              Promedio ponderado por muestra según hora local de Bogotá.
            </p>
            <div className="mt-3">
              <PatternBars
                rows={hourly.rows}
                ariaLabel="Patrón promedio por hora"
              />
            </div>
          </section>

          <section
            aria-labelledby="weekday-title"
            className="rounded-xl border border-[var(--rappi-line)] bg-[var(--rappi-surface)] p-4 sm:p-5"
          >
            <div className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className="h-4 w-1 rounded-full bg-[var(--rappi-ink)]"
              />
              <h2
                id="weekday-title"
                className="text-base font-bold text-[var(--rappi-ink)]"
              >
                Patrón por día de semana
              </h2>
            </div>
            <p className="mt-1 text-sm text-[var(--rappi-muted)]">
              Compara lunes a domingo con los filtros activos.
            </p>
            <div className="mt-3">
              <PatternBars
                rows={weekday.rows}
                ariaLabel="Patrón promedio por día de semana"
                color="#1a1a1a"
              />
            </div>
          </section>
        </div>

        <DataTable points={filteredPoints} />

        <QualityPanel
          quality={data.quality}
          anomaliesMeta={data.anomaliesMeta}
          days={data.days}
        />
      </main>

      <ChatPanel filters={filters} />
    </div>
  );
}
