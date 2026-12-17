"use client";

import { useState } from "react";
import { formatBogota, formatNumber } from "@/lib/filters";
import type { MinutePoint } from "@/types";

const PAGE_SIZE = 50;

export function DataTable({ points }: { points: MinutePoint[] }) {
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(points.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  const rows = points.slice(start, start + PAGE_SIZE);
  const firstRow = points.length === 0 ? 0 : start + 1;
  const lastRow = Math.min(start + PAGE_SIZE, points.length);

  return (
    <section
      aria-labelledby="table-title"
      className="rounded-xl border border-[var(--rappi-line)] bg-[var(--rappi-surface)]"
    >
      <div className="flex flex-wrap items-end justify-between gap-3 px-4 py-4 sm:px-5">
        <div>
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="h-4 w-1 rounded-full bg-[var(--rappi-orange)]"
            />
            <h2
              id="table-title"
              className="text-base font-bold text-[var(--rappi-ink)]"
            >
              Detalle por minuto
            </h2>
          </div>
          <p className="mt-1 text-sm text-[var(--rappi-muted)]">
            {points.length.toLocaleString("es-CO")} registros filtrados · hora
            Bogotá
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono text-[var(--rappi-muted)] tabular-nums">
            Mostrando {firstRow}–{lastRow} de{" "}
            {points.length.toLocaleString("es-CO")}
          </span>
          <button
            type="button"
            onClick={() => setPage(Math.max(1, safePage - 1))}
            disabled={safePage <= 1}
            className="rounded-md border border-[var(--rappi-line)] px-3 py-1.5 font-medium text-[var(--rappi-ink)] transition-colors hover:border-[var(--rappi-orange)] hover:text-[var(--rappi-orange-dark)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Anterior
          </button>
          <span className="rounded-md bg-[var(--rappi-orange-soft)] px-2 py-1 font-mono font-semibold text-[var(--rappi-orange-dark)]">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage(Math.min(totalPages, safePage + 1))}
            disabled={safePage >= totalPages}
            className="rounded-md border border-[var(--rappi-line)] px-3 py-1.5 font-medium text-[var(--rappi-ink)] transition-colors hover:border-[var(--rappi-orange)] hover:text-[var(--rappi-orange-dark)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Siguiente
          </button>
        </div>
      </div>

      <div className="overflow-x-auto border-t border-[var(--rappi-line)]">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead className="bg-[var(--rappi-panel)] text-[11px] font-semibold text-[var(--rappi-muted)]">
            <tr>
              <th className="whitespace-nowrap px-4 py-3 sm:px-5">
                Timestamp (Bogotá)
              </th>
              <th className="whitespace-nowrap px-4 py-3 text-right">
                Promedio
              </th>
              <th className="whitespace-nowrap px-4 py-3 text-right">
                Mínimo
              </th>
              <th className="whitespace-nowrap px-4 py-3 text-right">
                Máximo
              </th>
              <th className="whitespace-nowrap px-4 py-3 text-right">
                Último
              </th>
              <th className="whitespace-nowrap px-4 py-3 pr-5 text-right">
                Muestras
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--rappi-line)]">
            {rows.map((point) => (
              <tr
                key={point.ts}
                className="transition-colors hover:bg-[#fff8f5]"
              >
                <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-[var(--rappi-ink-soft)] sm:px-5">
                  {formatBogota(point.ts)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-[var(--rappi-ink)]">
                  {formatNumber(point.avg)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-[var(--rappi-muted)]">
                  {formatNumber(point.min)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-[var(--rappi-muted)]">
                  {formatNumber(point.max)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums text-[var(--rappi-ink)]">
                  {formatNumber(point.last)}
                </td>
                <td className="px-4 py-2.5 pr-5 text-right font-mono text-xs tabular-nums text-[var(--rappi-muted-soft)]">
                  {point.samples}
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-10 text-center text-sm text-[var(--rappi-muted)]"
                >
                  No hay registros para los filtros seleccionados.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
