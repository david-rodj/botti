"use client";

import { useMemo, useState } from "react";
import { ChatPanel } from "@/components/chat-panel";
import { DataTable } from "@/components/data-table";
import { MetricChart, PatternBars } from "@/components/metric-chart";
import { QualityPanel } from "@/components/quality-panel";
import {
  DEFAULT_FILTERS,
  WEEKDAY_LABELS,
  filterPoints,
  formatBogota,
  formatNumber,
  mergeFilters,
} from "@/lib/filters";
import { getAnomalies, getKpis, getPatterns, getSeries } from "@/lib/metrics";
import type { DashboardData, DayType, FilterState } from "@/types";

const SHORT_WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const BOGOTA_OFFSET_MS = 5 * 60 * 60 * 1000;

function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  return new Date(new Date(iso).getTime() - BOGOTA_OFFSET_MS)
    .toISOString()
    .slice(0, 16);
}

function fromLocalInput(value: string): string | null {
  if (!value) return null;
  return new Date(`${value}:00-05:00`).toISOString().replace(".000Z", "Z");
}

function toggleNumber(values: number[], item: number): number[] {
  return values.includes(item)
    ? values.filter((value) => value !== item)
    : [...values, item];
}

export function Dashboard({ data }: { data: DashboardData }) {
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);

  const filteredPoints = useMemo(
    () => filterPoints(data.points, filters),
    [data.points, filters],
  );
  const kpis = useMemo(() => getKpis(data.points, filters), [data.points, filters]);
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
      getAnomalies(
        data.anomalies,
        data.anomaliesMeta.method,
        filters,
        { limit: 20 },
      ),
    [data.anomalies, data.anomaliesMeta.method, filters],
  );

  const minLocal = toLocalInput(data.seriesMeta.from);
  const maxLocal = toLocalInput(data.seriesMeta.to);
  const activeFilterCount =
    (filters.from ? 1 : 0) +
    (filters.to ? 1 : 0) +
    (filters.hours.length > 0 ? 1 : 0) +
    (filters.weekdays.length > 0 ? 1 : 0) +
    (filters.dayType !== "all" ? 1 : 0);

  return (
    <div className="min-h-screen bg-[#f3f5f4] text-[#0f1b1a]">
      <header className="border-b border-[#243633] bg-[#0f1b1a] text-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="grid h-10 w-10 place-items-center rounded-xl bg-[#ff441f] text-xl font-black text-white"
            >
              b
            </span>
            <div>
              <p className="text-xl font-bold leading-none tracking-tight">botti</p>
              <p className="mt-1 text-xs text-[#a9b8b5]">AI-Powered Dashboard</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#334744] bg-[#162623] px-3 py-1.5 text-[#d6e0de]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#34d399]" aria-hidden="true" />
              Datos locales · sin BD externa
            </span>
            <span className="rounded-full border border-[#334744] px-3 py-1.5 font-mono text-[#d6e0de]">
              {data.seriesMeta.metric}
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-5 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <section className="grid gap-5 xl:grid-cols-[1.35fr_1fr] xl:items-end">
          <div>
            <p className="text-sm font-medium text-[#0e7c66]">
              Monitoreo sintético · 1 feb – 11 feb 2026 · America/Bogota
            </p>
            <h1 className="mt-2 max-w-3xl text-3xl font-bold tracking-tight text-[#0f1b1a] sm:text-4xl">
              Disponibilidad visible de tiendas, minuto a minuto.
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-[#4d5e5a]">
              Explora la serie agregada, detecta saltos atípicos y conversa con{" "}
              <span className="font-semibold text-[#0f1b1a]">botti</span> usando los
              mismos filtros. Cada cifra se calcula en TypeScript; el modelo solo
              redacta.
            </p>
          </div>

          <div className="rounded-2xl border border-[#dbe2df] bg-white p-4 shadow-[0_10px_30px_rgba(15,27,26,0.05)]">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-[#0f1b1a]">Filtros activos</h2>
              <span className="rounded-full bg-[#eef6f3] px-2.5 py-1 text-xs font-medium text-[#0e7c66]">
                {activeFilterCount === 0
                  ? "Sin filtros"
                  : `${activeFilterCount} activo${activeFilterCount === 1 ? "" : "s"}`}
              </span>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <label className="text-xs text-[#5c6b68]">
                Desde (Bogotá, inclusivo)
                <input
                  type="datetime-local"
                  value={toLocalInput(filters.from)}
                  min={minLocal}
                  max={maxLocal}
                  step={60}
                  onChange={(event) =>
                    setFilters((current) =>
                      mergeFilters(current, { from: fromLocalInput(event.target.value) }),
                    )
                  }
                  className="mt-1 block w-full rounded-lg border border-[#cfdad6] bg-white px-3 py-2 text-sm text-[#0f1b1a] outline-none focus:border-[#0e7c66]"
                />
              </label>
              <label className="text-xs text-[#5c6b68]">
                Hasta (Bogotá, exclusivo)
                <input
                  type="datetime-local"
                  value={toLocalInput(filters.to)}
                  min={minLocal}
                  max={maxLocal}
                  step={60}
                  onChange={(event) =>
                    setFilters((current) =>
                      mergeFilters(current, { to: fromLocalInput(event.target.value) }),
                    )
                  }
                  className="mt-1 block w-full rounded-lg border border-[#cfdad6] bg-white px-3 py-2 text-sm text-[#0f1b1a] outline-none focus:border-[#0e7c66]"
                />
              </label>
            </div>

            <fieldset className="mt-4">
              <legend className="text-xs text-[#5c6b68]">Tipo de día</legend>
              <div className="mt-1.5 inline-flex rounded-lg border border-[#cfdad6] bg-[#f8faf9] p-0.5 text-xs">
                {(
                  [
                    ["all", "Todos"],
                    ["weekday", "Entre semana"],
                    ["weekend", "Fin de semana"],
                  ] as [DayType, string][]
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={filters.dayType === value}
                    onClick={() =>
                      setFilters((current) => mergeFilters(current, { dayType: value }))
                    }
                    className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                      filters.dayType === value
                        ? "bg-[#0f1b1a] text-white"
                        : "text-[#4d5e5a] hover:text-[#0f1b1a]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="mt-4">
              <legend className="text-xs text-[#5c6b68]">
                Horas Bogotá {filters.hours.length === 0 ? "· todas" : "· seleccionadas"}
              </legend>
              <div className="mt-1.5 flex flex-wrap gap-1">
                <button
                  type="button"
                  aria-pressed={filters.hours.length === 0}
                  onClick={() =>
                    setFilters((current) => mergeFilters(current, { hours: [] }))
                  }
                  className={`rounded-md border px-2 py-1 text-[11px] ${
                    filters.hours.length === 0
                      ? "border-[#0e7c66] bg-[#eef6f3] font-semibold text-[#0e7c66]"
                      : "border-[#dbe2df] text-[#4d5e5a]"
                  }`}
                >
                  Todas
                </button>
                {Array.from({ length: 24 }, (_, hour) => {
                  const active = filters.hours.includes(hour);
                  return (
                    <button
                      key={hour}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        setFilters((current) =>
                          mergeFilters(current, {
                            hours: toggleNumber(current.hours, hour),
                          }),
                        )
                      }
                      className={`rounded-md border px-1.5 py-1 font-mono text-[11px] tabular-nums ${
                        active
                          ? "border-[#0e7c66] bg-[#eef6f3] font-semibold text-[#0e7c66]"
                          : "border-[#dbe2df] text-[#4d5e5a]"
                      }`}
                    >
                      {String(hour).padStart(2, "0")}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="mt-3">
              <legend className="text-xs text-[#5c6b68]">
                Días {filters.weekdays.length === 0 ? "· todos" : "· seleccionados"}
              </legend>
              <div className="mt-1.5 flex flex-wrap gap-1">
                <button
                  type="button"
                  aria-pressed={filters.weekdays.length === 0}
                  onClick={() =>
                    setFilters((current) => mergeFilters(current, { weekdays: [] }))
                  }
                  className={`rounded-md border px-2 py-1 text-[11px] ${
                    filters.weekdays.length === 0
                      ? "border-[#0e7c66] bg-[#eef6f3] font-semibold text-[#0e7c66]"
                      : "border-[#dbe2df] text-[#4d5e5a]"
                  }`}
                >
                  Todos
                </button>
                {SHORT_WEEKDAYS.map((label, index) => {
                  const day = index + 1;
                  const active = filters.weekdays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      aria-pressed={active}
                      title={WEEKDAY_LABELS[index]}
                      onClick={() =>
                        setFilters((current) =>
                          mergeFilters(current, {
                            weekdays: toggleNumber(current.weekdays, day),
                          }),
                        )
                      }
                      className={`rounded-md border px-2 py-1 text-[11px] ${
                        active
                          ? "border-[#0e7c66] bg-[#eef6f3] font-semibold text-[#0e7c66]"
                          : "border-[#dbe2df] text-[#4d5e5a]"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#e5ebe8] pt-3">
              <p className="text-[11px] text-[#6b7a77]">
                Rango disponible: {formatBogota(data.seriesMeta.from)} →{" "}
                {formatBogota(data.seriesMeta.to)}
              </p>
              <button
                type="button"
                onClick={() => setFilters(DEFAULT_FILTERS)}
                disabled={activeFilterCount === 0}
                className="rounded-lg border border-[#cfdad6] px-3 py-1.5 text-xs font-medium text-[#0f1b1a] disabled:cursor-not-allowed disabled:opacity-40"
              >
                Limpiar filtros
              </button>
            </div>
          </div>
        </section>

        <section aria-label="Indicadores clave" className="overflow-hidden rounded-2xl border border-[#dbe2df] bg-white">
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
            />
            <KpiCell
              label="Promedio ponderado"
              value={formatNumber(kpis.average)}
              detail={`${kpis.samples.toLocaleString("es-CO")} muestras · ${kpis.observedMinutes.toLocaleString("es-CO")} minutos observados`}
            />
            <KpiCell
              label="Mínimo"
              value={formatNumber(kpis.minimum?.value)}
              detail={kpis.minimum ? formatBogota(kpis.minimum.ts) : "—"}
            />
            <KpiCell
              label="Máximo"
              value={formatNumber(kpis.maximum?.value)}
              detail={kpis.maximum ? formatBogota(kpis.maximum.ts) : "—"}
            />
          </div>
        </section>

        <div className="grid gap-5 xl:grid-cols-12">
          <div className="space-y-5 xl:col-span-8">
            <section
              aria-labelledby="series-title"
              className="rounded-2xl border border-[#dbe2df] bg-white p-5 sm:p-6"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 id="series-title" className="text-base font-semibold text-[#0f1b1a]">
                    Disponibilidad promedio por minuto
                  </h2>
                  <p className="mt-1 text-sm text-[#5c6b68]">
                    Promedio de las observaciones de cada minuto en tiendas visibles
                    (métrica sintética agregada).
                  </p>
                </div>
                <span className="rounded-full bg-[#fff3ef] px-2.5 py-1 text-xs font-medium text-[#c2410c]">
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

            <div className="grid gap-5 lg:grid-cols-2">
              <section
                aria-labelledby="hourly-title"
                className="rounded-2xl border border-[#dbe2df] bg-white p-5"
              >
                <h2 id="hourly-title" className="text-base font-semibold text-[#0f1b1a]">
                  Patrón por hora
                </h2>
                <p className="mt-1 text-sm text-[#5c6b68]">
                  Promedio ponderado por muestra según hora local de Bogotá.
                </p>
                <div className="mt-3">
                  <PatternBars rows={hourly.rows} ariaLabel="Patrón promedio por hora" />
                </div>
              </section>

              <section
                aria-labelledby="weekday-title"
                className="rounded-2xl border border-[#dbe2df] bg-white p-5"
              >
                <h2 id="weekday-title" className="text-base font-semibold text-[#0f1b1a]">
                  Patrón por día de semana
                </h2>
                <p className="mt-1 text-sm text-[#5c6b68]">
                  Compara lunes a domingo con los filtros activos.
                </p>
                <div className="mt-3">
                  <PatternBars
                    rows={weekday.rows}
                    ariaLabel="Patrón promedio por día de semana"
                    color="#ff441f"
                  />
                </div>
              </section>
            </div>
          </div>

          <aside className="space-y-5 xl:col-span-4">
            <ChatPanel filters={filters} />
            <section
              aria-labelledby="anomalies-title"
              className="rounded-2xl border border-[#f0d7cf] bg-[#fffaf8] p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 id="anomalies-title" className="text-base font-semibold text-[#0f1b1a]">
                    Saltos atípicos
                  </h2>
                  <p className="mt-1 text-sm text-[#6b5a54]">
                    Ranking por severidad; pares caída/rebote agrupados.
                  </p>
                </div>
                <span className="rounded-full bg-[#ffe7de] px-2.5 py-1 text-xs font-semibold text-[#b93a16]">
                  {anomalies.total.toLocaleString("es-CO")} en total
                </span>
              </div>

              <ol className="mt-4 max-h-[520px] space-y-2 overflow-y-auto pr-1">
                {anomalies.items.map((anomaly) => (
                  <li
                    key={anomaly.id}
                    className="rounded-xl border border-[#f1e1db] bg-white px-3 py-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 font-medium ${
                          anomaly.kind === "drop_rebound"
                            ? "bg-[#eef6f3] text-[#0e7c66]"
                            : "bg-[#fff3ef] text-[#c2410c]"
                        }`}
                      >
                        {anomaly.kind === "drop_rebound"
                          ? "Par caída/rebote"
                          : "Salto simple"}
                      </span>
                      <span className="font-mono tabular-nums text-[#5c6b68]">
                        {formatBogota(anomaly.startTs)}
                      </span>
                    </div>
                    <dl className="mt-2 grid grid-cols-3 gap-2 tabular-nums">
                      <div>
                        <dt className="text-[#8a7b76]">
                          {anomaly.drop !== 0 ? "Caída" : "Sin caída"}
                        </dt>
                        <dd className="font-mono font-semibold text-[#0f1b1a]">
                          {anomaly.drop !== 0 ? formatNumber(anomaly.drop) : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#8a7b76]">Rebote</dt>
                        <dd className="font-mono font-semibold text-[#0f1b1a]">
                          {anomaly.rebound !== null
                            ? formatNumber(anomaly.rebound)
                            : "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[#8a7b76]">Cambio neto</dt>
                        <dd className="font-mono font-semibold text-[#0f1b1a]">
                          {formatNumber(anomaly.netChange)}
                        </dd>
                      </div>
                    </dl>
                  </li>
                ))}
                {anomalies.items.length === 0 && (
                  <li className="rounded-xl border border-dashed border-[#f1d7cf] px-3 py-6 text-center text-[#6b5a54]">
                    No hay anomalías para los filtros seleccionados.
                  </li>
                )}
              </ol>
              <p className="mt-3 text-[11px] leading-5 text-[#7a6963]">
                Señal estadística exploratoria (IQR 3× sobre deltas sin huecos). No
                confirma incidentes ni causas.
              </p>
            </section>
          </aside>
        </div>

        <DataTable points={filteredPoints} />

        <QualityPanel
          quality={data.quality}
          anomaliesMeta={data.anomaliesMeta}
          days={data.days}
        />
      </main>
    </div>
  );
}

function KpiCell({
  label,
  value,
  detail,
  accent = false,
}: {
  label: string;
  value: string;
  detail: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`border-b border-r border-[#e5ebe8] p-4 last:border-r-0 sm:p-5 ${
        accent ? "bg-[#0f1b1a] text-white" : "bg-white"
      }`}
    >
      <p className={`text-xs ${accent ? "text-[#a9b8b5]" : "text-[#5c6b68]"}`}>{label}</p>
      <p
        className={`mt-1.5 break-words font-mono text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl ${
          accent ? "text-white" : "text-[#0f1b1a]"
        }`}
      >
        {value}
      </p>
      <p className={`mt-1.5 text-[11px] ${accent ? "text-[#a9b8b5]" : "text-[#6b7a77]"}`}>
        {detail}
      </p>
    </div>
  );
}
