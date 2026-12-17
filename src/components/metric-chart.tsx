"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatBogota, formatNumber } from "@/lib/filters";
import type { MinutePoint, PatternRow } from "@/types";

const AXIS = "#6b7a77";
const GRID = "#e5ebe8";

function compact(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)} M`;
  if (Math.abs(value) >= 1_000) return `${Math.round(value / 1_000)} k`;
  return String(Math.round(value));
}

export function MetricChart({
  points,
  downsampled,
  sourcePointCount,
}: {
  points: MinutePoint[];
  downsampled: boolean;
  sourcePointCount: number;
}) {
  const data = points.map((point) => ({
    label: formatBogota(point.ts),
    avg: point.avg,
    samples: point.samples,
  }));

  if (sourcePointCount === 0) {
    return (
      <div className="flex h-[320px] items-center justify-center rounded-xl border border-dashed border-[#cfdad6] bg-[#f8faf9] px-6 text-center text-sm text-[#5c6b68]">
        No hay observaciones para los filtros seleccionados. Amplía el rango o
        limpia algún filtro.
      </div>
    );
  }

  return (
    <div className="h-[320px] w-full" aria-label="Serie temporal de disponibilidad promedio por minuto">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 10, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: AXIS, fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: GRID }}
            minTickGap={52}
            tickFormatter={(value: string) => value.slice(5)}
          />
          <YAxis
            tick={{ fill: AXIS, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={58}
            tickFormatter={(value: number) => compact(value)}
          />
          <Tooltip
            contentStyle={{
              borderRadius: 10,
              border: "1px solid #dbe2df",
              fontSize: 12,
              boxShadow: "0 8px 24px rgba(15,27,26,.10)",
            }}
            labelStyle={{ color: "#0f1b1a", fontWeight: 600 }}
            formatter={(value) => [
              formatNumber(typeof value === "number" ? value : Number(value)),
              "Promedio",
            ]}
            labelFormatter={(label) => `${String(label)} (hora Bogotá)`}
          />
          <Line
            type="monotone"
            dataKey="avg"
            stroke="#ff441f"
            strokeWidth={1.8}
            dot={false}
            activeDot={{ r: 3, fill: "#0f1b1a", stroke: "#ffffff" }}
            connectNulls={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
      <p className="mt-1 text-xs text-[#6b7a77]">
        {downsampled
          ? `Vista reducida para rendimiento: ${sourcePointCount.toLocaleString("es-CO")} minutos filtrados; la línea se corta en cada hueco real.`
          : "Cada punto es un minuto real; la línea se corta cuando no hay observaciones."}
      </p>
    </div>
  );
}

export function PatternBars({
  rows,
  ariaLabel,
  color = "#0e7c66",
}: {
  rows: PatternRow[];
  ariaLabel: string;
  color?: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="flex h-[190px] items-center justify-center text-sm text-[#6b7a77]">
        Sin datos en este patrón.
      </div>
    );
  }

  return (
    <div className="h-[210px] w-full" aria-label={ariaLabel}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: AXIS, fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: GRID }}
            interval={rows.length > 12 ? 1 : 0}
          />
          <YAxis
            tick={{ fill: AXIS, fontSize: 11 }}
            tickLine={false}
            axisLine={false}
            width={54}
            tickFormatter={(value: number) => compact(value)}
          />
          <Tooltip
            cursor={{ fill: "rgba(14,124,102,0.08)" }}
            contentStyle={{
              borderRadius: 10,
              border: "1px solid #dbe2df",
              fontSize: 12,
            }}
            formatter={(value, _name, item) => [
              formatNumber(typeof value === "number" ? value : Number(value)),
              `Promedio · ${item.payload.samples.toLocaleString("es-CO")} muestras`,
            ]}
          />
          <Bar
            dataKey="average"
            fill={color}
            radius={[4, 4, 0, 0]}
            maxBarSize={36}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
