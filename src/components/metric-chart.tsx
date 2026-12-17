"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatBogota, formatNumber } from "@/lib/filters";
import type { MinutePoint, PatternRow } from "@/types";

const AXIS = "#8c857f";
const GRID = "#eeeae6";
const LINE = "#e7e4e0";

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
      <div className="flex h-[320px] items-center justify-center rounded-lg border border-dashed border-[var(--rappi-orange-line)] bg-[var(--rappi-panel)] px-6 text-center text-sm text-[var(--rappi-muted)] sm:h-[340px]">
        No hay observaciones para los filtros seleccionados. Amplía el rango o
        limpia algún filtro.
      </div>
    );
  }

  return (
    <div>
      <div
        className="h-[320px] w-full sm:h-[340px]"
        aria-label="Serie temporal de disponibilidad promedio por minuto"
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id="bottiAvgGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ff441f" stopOpacity={0.24} />
                <stop offset="100%" stopColor="#ff441f" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fill: AXIS, fontSize: 11 }}
              tickLine={false}
              axisLine={{ stroke: LINE }}
              minTickGap={56}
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
                borderRadius: 8,
                border: "1px solid #e7e4e0",
                background: "#ffffff",
                fontSize: 12,
                boxShadow: "0 10px 28px rgba(26,26,26,0.10)",
              }}
              labelStyle={{ color: "#1a1a1a", fontWeight: 600 }}
              itemStyle={{ color: "#b3260b" }}
              formatter={(value) => [
                formatNumber(typeof value === "number" ? value : Number(value)),
                "Promedio",
              ]}
              labelFormatter={(label) => `${String(label)} (hora Bogotá)`}
            />
            <Area
              type="monotone"
              dataKey="avg"
              stroke="#ff441f"
              strokeWidth={2}
              fill="url(#bottiAvgGradient)"
              dot={false}
              activeDot={{ r: 4, fill: "#1a1a1a", stroke: "#ffffff", strokeWidth: 2 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--rappi-muted-soft)]">
        <span className="inline-flex items-center gap-2 font-medium text-[var(--rappi-muted)]">
          <span
            aria-hidden="true"
            className="h-0.5 w-4 rounded-full bg-[var(--rappi-orange)]"
          />
          Promedio por minuto
        </span>
        <span>
          {downsampled
            ? `Vista reducida para rendimiento: ${sourcePointCount.toLocaleString("es-CO")} minutos filtrados; la serie se corta en cada hueco real.`
            : "Cada punto es un minuto real; la serie se corta cuando no hay observaciones."}
        </span>
      </div>
    </div>
  );
}

export function PatternBars({
  rows,
  ariaLabel,
  color = "#ff441f",
}: {
  rows: PatternRow[];
  ariaLabel: string;
  color?: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="flex h-[210px] items-center justify-center rounded-lg border border-dashed border-[var(--rappi-line)] text-sm text-[var(--rappi-muted)]">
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
            axisLine={{ stroke: LINE }}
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
            cursor={{ fill: "rgba(255,68,31,0.06)" }}
            contentStyle={{
              borderRadius: 8,
              border: "1px solid #e7e4e0",
              background: "#ffffff",
              fontSize: 12,
              boxShadow: "0 10px 28px rgba(26,26,26,0.10)",
            }}
            labelStyle={{ color: "#1a1a1a", fontWeight: 600 }}
            formatter={(value, _name, item) => [
              formatNumber(typeof value === "number" ? value : Number(value)),
              `Promedio · ${item.payload.samples.toLocaleString("es-CO")} muestras`,
            ]}
          />
          <Bar
            dataKey="average"
            fill={color}
            radius={[3, 3, 0, 0]}
            maxBarSize={30}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
