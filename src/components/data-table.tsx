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

  return (
    <section aria-labelledby="table-title" className="rounded-2xl border border-[#dbe2df] bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="table-title" className="text-base font-semibold text-[#0f1b1a]">
            Detalle por minuto
          </h2>
          <p className="mt-1 text-sm text-[#5c6b68]">
            {points.length.toLocaleString("es-CO")} registros filtrados · hora Bogotá
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <button
            type="button"
            onClick={() => setPage(Math.max(1, safePage - 1))}
            disabled={safePage <= 1}
            className="rounded-lg border border-[#cfdad6] px-3 py-1.5 text-[#0f1b1a] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Anterior
          </button>
          <span className="tabular-nums text-[#5c6b68]">
            {safePage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => setPage(Math.min(totalPages, safePage + 1))}
            disabled={safePage >= totalPages}
            className="rounded-lg border border-[#cfdad6] px-3 py-1.5 text-[#0f1b1a] disabled:cursor-not-allowed disabled:opacity-40"
          >
            Siguiente
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#dbe2df] text-xs font-medium text-[#5c6b68]">
              <th className="py-2 pr-4">Timestamp (Bogotá)</th>
              <th className="py-2 pr-4 text-right">Promedio</th>
              <th className="py-2 pr-4 text-right">Mínimo</th>
              <th className="py-2 pr-4 text-right">Máximo</th>
              <th className="py-2 pr-4 text-right">Último</th>
              <th className="py-2 text-right">Muestras</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((point) => (
              <tr key={point.ts} className="border-b border-[#eef2f0] tabular-nums text-[#1d2b29]">
                <td className="py-2 pr-4 font-mono text-xs">{formatBogota(point.ts)}</td>
                <td className="py-2 pr-4 text-right">{formatNumber(point.avg)}</td>
                <td className="py-2 pr-4 text-right">{formatNumber(point.min)}</td>
                <td className="py-2 pr-4 text-right">{formatNumber(point.max)}</td>
                <td className="py-2 pr-4 text-right">{formatNumber(point.last)}</td>
                <td className="py-2 text-right text-[#5c6b68]">{point.samples}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[#5c6b68]">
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
