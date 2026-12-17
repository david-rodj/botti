"use client";

import {
  DEFAULT_FILTERS,
  WEEKDAY_LABELS,
  formatBogota,
  mergeFilters,
} from "@/lib/filters";
import type { DayType, FilterState } from "@/types";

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

const DAY_TYPES: [DayType, string][] = [
  ["all", "Todos"],
  ["weekday", "Entre semana"],
  ["weekend", "Fin de semana"],
];

export function FilterPanel({
  filters,
  onChange,
  range,
}: {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  range: { from: string; to: string };
}) {
  const minLocal = toLocalInput(range.from);
  const maxLocal = toLocalInput(range.to);
  const activeCount =
    (filters.from ? 1 : 0) +
    (filters.to ? 1 : 0) +
    (filters.hours.length > 0 ? 1 : 0) +
    (filters.weekdays.length > 0 ? 1 : 0) +
    (filters.dayType !== "all" ? 1 : 0);

  function patch(partial: Partial<FilterState>) {
    onChange(mergeFilters(filters, partial));
  }

  const chipBase =
    "rounded-md border px-2 py-1 text-[11px] font-medium transition-colors";
  const chipActive =
    "border-[var(--rappi-orange)] bg-[var(--rappi-orange-soft)] text-[var(--rappi-orange-dark)]";
  const chipIdle =
    "border-[var(--rappi-line)] bg-white text-[var(--rappi-muted)] hover:border-[var(--rappi-line-strong)] hover:text-[var(--rappi-ink)]";

  return (
    <section
      aria-labelledby="filters-title"
      className="rounded-xl border border-[var(--rappi-line)] bg-[var(--rappi-surface)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--rappi-line)] px-4 py-3.5 sm:px-5">
        <div className="flex flex-wrap items-center gap-2.5">
          <span
            aria-hidden="true"
            className="h-5 w-1 rounded-full bg-[var(--rappi-orange)]"
          />
          <h2 id="filters-title" className="text-sm font-bold text-[var(--rappi-ink)]">
            Alcance del análisis
          </h2>
          <span className="rounded-full bg-[var(--rappi-orange-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--rappi-orange-dark)]">
            {activeCount === 0
              ? "Rango completo"
              : `${activeCount} filtro${activeCount === 1 ? "" : "s"} activo${activeCount === 1 ? "" : "s"}`}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onChange(DEFAULT_FILTERS)}
          disabled={activeCount === 0}
          className="rounded-md border border-[var(--rappi-line)] px-3 py-1.5 text-xs font-medium text-[var(--rappi-ink)] transition-colors hover:border-[var(--rappi-orange)] hover:text-[var(--rappi-orange-dark)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Limpiar filtros
        </button>
      </div>

      <div className="grid gap-5 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.4fr)]">
        <div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <label className="text-xs font-medium text-[var(--rappi-muted)]">
              Desde · Bogotá
              <input
                type="datetime-local"
                value={toLocalInput(filters.from)}
                min={minLocal}
                max={maxLocal}
                step={60}
                onChange={(event) =>
                  patch({ from: fromLocalInput(event.target.value) })
                }
                className="mt-1.5 block w-full rounded-lg border border-[var(--rappi-line)] bg-white px-3 py-2 font-mono text-xs text-[var(--rappi-ink)] outline-none transition-colors focus:border-[var(--rappi-orange)]"
              />
            </label>
            <label className="text-xs font-medium text-[var(--rappi-muted)]">
              Hasta · Bogotá (exclusivo)
              <input
                type="datetime-local"
                value={toLocalInput(filters.to)}
                min={minLocal}
                max={maxLocal}
                step={60}
                onChange={(event) =>
                  patch({ to: fromLocalInput(event.target.value) })
                }
                className="mt-1.5 block w-full rounded-lg border border-[var(--rappi-line)] bg-white px-3 py-2 font-mono text-xs text-[var(--rappi-ink)] outline-none transition-colors focus:border-[var(--rappi-orange)]"
              />
            </label>
          </div>

          <fieldset className="mt-4">
            <legend className="text-xs font-medium text-[var(--rappi-muted)]">
              Tipo de día
            </legend>
            <div className="mt-1.5 inline-flex rounded-lg border border-[var(--rappi-line)] bg-[var(--rappi-panel)] p-0.5 text-xs">
              {DAY_TYPES.map(([value, label]) => {
                const active = filters.dayType === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => patch({ dayType: value })}
                    className={`rounded-md px-2.5 py-1.5 font-medium transition-colors ${
                      active
                        ? "bg-[var(--rappi-ink)] text-white"
                        : "text-[var(--rappi-muted)] hover:text-[var(--rappi-ink)]"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>

        <div className="space-y-4">
          <fieldset>
            <legend className="text-xs font-medium text-[var(--rappi-muted)]">
              Horas locales de Bogotá{" "}
              <span className="font-normal text-[var(--rappi-muted-soft)]">
                {filters.hours.length === 0
                  ? "· todas"
                  : `· ${filters.hours.length} seleccionadas`}
              </span>
            </legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                aria-pressed={filters.hours.length === 0}
                onClick={() => patch({ hours: [] })}
                className={`${chipBase} ${filters.hours.length === 0 ? chipActive : chipIdle}`}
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
                    aria-label={`Hora ${hour} de Bogotá`}
                    onClick={() => patch({ hours: toggleNumber(filters.hours, hour) })}
                    className={`${chipBase} min-w-8 px-1.5 py-1 font-mono tabular-nums ${
                      active ? chipActive : chipIdle
                    }`}
                  >
                    {String(hour).padStart(2, "0")}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend className="text-xs font-medium text-[var(--rappi-muted)]">
              Días de la semana{" "}
              <span className="font-normal text-[var(--rappi-muted-soft)]">
                {filters.weekdays.length === 0
                  ? "· todos"
                  : `· ${filters.weekdays.length} seleccionados`}
              </span>
            </legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                aria-pressed={filters.weekdays.length === 0}
                onClick={() => patch({ weekdays: [] })}
                className={`${chipBase} ${filters.weekdays.length === 0 ? chipActive : chipIdle}`}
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
                      patch({ weekdays: toggleNumber(filters.weekdays, day) })
                    }
                    className={`${chipBase} ${active ? chipActive : chipIdle}`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--rappi-line)] px-4 py-2.5 text-[11px] text-[var(--rappi-muted-soft)] sm:px-5">
        <p>
          Datos disponibles:{" "}
          <span className="font-mono text-[var(--rappi-muted)]">
            {formatBogota(range.from)} → {formatBogota(range.to)}
          </span>{" "}
          (Bogotá)
        </p>
        <p>Los promedios se ponderan por número de muestras.</p>
      </div>
    </section>
  );
}
