#!/usr/bin/env python3
"""Build deterministic, compact analytics artifacts from Rappi availability CSVs.

Only the Python standard library is required. Filenames are used for lineage,
never to infer observation dates or chronological order.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
import re
import sys
from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path
from typing import Any, Iterable

EXPECTED_METRIC = "synthetic_monitoring_visible_stores"
EXPECTED_COLUMNS = 367
EXPECTED_TIMEZONE = "GMT-0500 (hora estándar de Colombia)"
BOGOTA = timezone(timedelta(hours=-5), name="America/Bogota")
UTC = timezone.utc
METADATA_COLUMNS = ["Plot name", "metric (sf_metric)", "Value Prefix", "Value Suffix"]
MONTHS = {
    "Jan": 1,
    "Feb": 2,
    "Mar": 3,
    "Apr": 4,
    "May": 5,
    "Jun": 6,
    "Jul": 7,
    "Aug": 8,
    "Sep": 9,
    "Oct": 10,
    "Nov": 11,
    "Dec": 12,
}
TIMESTAMP_RE = re.compile(
    r"^(?P<weekday>[A-Za-z]{3}) (?P<month>[A-Za-z]{3}) "
    r"(?P<day>\d{1,2}) (?P<year>\d{4}) "
    r"(?P<hour>\d{2}):(?P<minute>\d{2}):(?P<second>\d{2}) "
    r"(?P<offset>GMT[+-]\d{4}) \((?P<tz_name>[^)]+)\)$"
)
Number = int | float


@dataclass(frozen=True)
class Observation:
    metric: str
    plot_name: str
    ts_utc: datetime
    ts_bogota: datetime
    value: Number
    source_file: str
    source_sha256: str


def iso_z(value: datetime) -> str:
    """Serialize an aware datetime in UTC without unnecessary milliseconds."""
    return value.astimezone(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")


def parse_timestamp_header(header: str, source_file: str) -> tuple[datetime, str]:
    match = TIMESTAMP_RE.fullmatch(header.strip())
    if not match:
        raise ValueError(f"Timestamp inválido en {source_file}: {header!r}")

    parts = match.groupdict()
    timezone_label = f"{parts['offset']} ({parts['tz_name']})"
    if timezone_label != EXPECTED_TIMEZONE:
        raise ValueError(
            f"Zona horaria no soportada en {source_file}: {timezone_label!r}"
        )

    try:
        month = MONTHS[parts["month"]]
        local_naive = datetime(
            int(parts["year"]),
            month,
            int(parts["day"]),
            int(parts["hour"]),
            int(parts["minute"]),
            int(parts["second"]),
        )
    except (KeyError, ValueError) as exc:
        raise ValueError(f"Fecha inválida en {source_file}: {header!r}") from exc

    local = local_naive.replace(tzinfo=BOGOTA)
    return local.astimezone(UTC), timezone_label


def parse_number(raw: str) -> Number:
    stripped = raw.strip()
    if re.fullmatch(r"[+-]?\d+", stripped):
        return int(stripped)
    value = float(stripped)
    if not math.isfinite(value):
        raise ValueError("El valor debe ser finito")
    return value


def percentile(values: Iterable[Number], probability: float) -> float:
    """Linear-interpolated percentile, equivalent to NumPy's linear method."""
    ordered = sorted(float(value) for value in values)
    if not ordered:
        raise ValueError("No se puede calcular un percentil de una lista vacía")
    if len(ordered) == 1:
        return ordered[0]
    position = (len(ordered) - 1) * probability
    lower = math.floor(position)
    upper = math.ceil(position)
    fraction = position - lower
    return ordered[lower] + (ordered[upper] - ordered[lower]) * fraction


def write_json(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":"), allow_nan=False),
        encoding="utf-8",
    )


def detect_anomalies(feature_rows: list[dict[str, Any]]) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    valid_deltas = [row for row in feature_rows if row["delta_prev"] is not None]
    deltas = [row["delta_prev"] for row in valid_deltas]
    fallback_reason: str | None = None

    if not deltas or min(deltas) == max(deltas):
        method = "percentile_0.5_99.5_fallback"
        fallback_reason = "Sin variabilidad suficiente en los deltas válidos"
        candidates: list[dict[str, Any]] = []
    else:
        q1 = percentile(deltas, 0.25)
        q3 = percentile(deltas, 0.75)
        iqr = q3 - q1
        if len(deltas) < 30 or iqr <= 0:
            method = "percentile_0.5_99.5_fallback"
            fallback_reason = (
                f"Baseline IQR no robusta: {len(deltas)} deltas válidos, IQR={iqr}"
            )
            lower = percentile(deltas, 0.005)
            upper = percentile(deltas, 0.995)
        else:
            method = "iqr_3x"
            lower = q1 - 3 * iqr
            upper = q3 + 3 * iqr
        candidates = [
            row
            for row in valid_deltas
            if row["delta_prev"] < lower or row["delta_prev"] > upper
        ]

    candidates.sort(key=lambda row: row["ts_utc"])
    used: set[int] = set()
    grouped: list[dict[str, Any]] = []

    def continuous_between(left_index: int, right_index: int) -> bool:
        return all(
            feature_rows[index]["gap_sec"] is not None
            and feature_rows[index]["gap_sec"] <= 30
            for index in range(left_index + 1, right_index + 1)
        )

    def make_incident(members: list[dict[str, Any]], kind: str) -> dict[str, Any]:
        members = sorted(members, key=lambda row: row["ts_utc"])
        member_deltas = [float(row["delta_prev"]) for row in members]
        negative = [delta for delta in member_deltas if delta < 0]
        positive = [delta for delta in member_deltas if delta > 0]
        return {
            "startTs": iso_z(members[0]["ts_utc"]),
            "endTs": iso_z(members[-1]["ts_utc"]),
            "kind": kind,
            "drop": min(negative) if negative else 0.0,
            "rebound": max(positive) if positive else None,
            "netChange": round(sum(member_deltas), 6),
            "severity": round(max(abs(delta) for delta in member_deltas), 6),
            "memberCount": len(members),
        }

    for index, candidate in enumerate(candidates):
        if index in used:
            continue
        pair_index: int | None = None
        for other_index in range(index + 1, len(candidates)):
            if other_index in used:
                continue
            other = candidates[other_index]
            separation = (other["ts_utc"] - candidate["ts_utc"]).total_seconds()
            if separation > 360:
                break
            if separation < 240:
                continue
            first_delta = float(candidate["delta_prev"])
            second_delta = float(other["delta_prev"])
            if first_delta * second_delta >= 0:
                continue
            larger = max(abs(first_delta), abs(second_delta))
            smaller = min(abs(first_delta), abs(second_delta))
            if larger == 0 or smaller / larger < 0.5:
                continue
            if not continuous_between(candidate["row_index"], other["row_index"]):
                continue
            pair_index = other_index
            break

        if pair_index is None:
            grouped.append(make_incident([candidate], "single"))
            used.add(index)
        else:
            grouped.append(make_incident([candidate, candidates[pair_index]], "drop_rebound"))
            used.update({index, pair_index})

    grouped.sort(key=lambda row: (row["startTs"], -row["severity"], row["endTs"]))
    grouped = [
        {"id": f"anom_{index:06d}", **incident}
        for index, incident in enumerate(grouped, start=1)
    ]

    quality = {
        "method": method,
        "fallbackReason": fallback_reason,
        "validDeltas": len(deltas),
        "rawCount": len(candidates),
        "groupedCount": len(grouped),
        "dropReboundPairs": sum(row["kind"] == "drop_rebound" for row in grouped),
    }
    return grouped, quality


def expected_slots_between(start: datetime, end_exclusive: datetime) -> int:
    return max(0, int((end_exclusive - start).total_seconds() // 10))


def run_pipeline(input_dir: Path, output_dir: Path, audit_dir: Path, expected_files: int) -> None:
    if not input_dir.is_dir():
        raise ValueError(f"No existe la carpeta de entrada: {input_dir}")

    files = sorted(input_dir.rglob("*.csv"), key=lambda path: path.name)
    if not files:
        raise ValueError(f"No se encontraron CSV en: {input_dir}")

    hash_groups: dict[str, list[Path]] = defaultdict(list)
    for path in files:
        hash_groups[hashlib.sha256(path.read_bytes()).hexdigest()].append(path)

    canonical_files = [sorted(group, key=lambda path: path.name)[0] for group in hash_groups.values()]
    canonical_files.sort(key=lambda path: path.name)

    observations: dict[tuple[str, str, datetime], list[Observation]] = defaultdict(list)
    metrics: set[str] = set()
    plot_names: set[str] = set()
    timezone_labels: set[str] = set()
    value_prefixes: set[str] = set()
    value_suffixes: set[str] = set()
    unexpected_column_counts: list[dict[str, Any]] = []
    raw_cells = 0
    empty_values = 0
    invalid_values = 0
    negative_values = 0

    for path in canonical_files:
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        with path.open("r", encoding="utf-8-sig", newline="") as handle:
            reader = csv.reader(handle)
            try:
                header = next(reader)
            except StopIteration as exc:
                raise ValueError(f"Archivo vacío: {path.name}") from exc

            if header[:4] != METADATA_COLUMNS:
                raise ValueError(f"Metadatos inesperados en {path.name}: {header[:4]!r}")
            if len(header) != EXPECTED_COLUMNS:
                unexpected_column_counts.append({"file": path.name, "columns": len(header)})

            parsed_headers = [
                (parse_timestamp_header(column, path.name), column)
                for column in header[4:]
            ]
            for (_, timezone_label), _ in parsed_headers:
                timezone_labels.add(timezone_label)

            for row in reader:
                if not row:
                    continue
                if len(row) != len(header):
                    raise ValueError(
                        f"Fila con {len(row)} celdas; se esperaban {len(header)} en {path.name}"
                    )

                plot_name = row[0].strip()
                metric = row[1].strip()
                plot_names.add(plot_name)
                metrics.add(metric)
                value_prefixes.add(row[2].strip())
                value_suffixes.add(row[3].strip())

                for column_index, ((ts_utc, _), _) in enumerate(parsed_headers, start=4):
                    raw_cells += 1
                    raw_value = row[column_index].strip()
                    if not raw_value:
                        empty_values += 1
                        continue
                    try:
                        value = parse_number(raw_value)
                    except (ValueError, TypeError):
                        invalid_values += 1
                        continue
                    if value < 0:
                        negative_values += 1
                        continue

                    ts_bogota = ts_utc.astimezone(BOGOTA)
                    key = (metric, plot_name, ts_utc)
                    observations[key].append(
                        Observation(
                            metric=metric,
                            plot_name=plot_name,
                            ts_utc=ts_utc,
                            ts_bogota=ts_bogota,
                            value=value,
                            source_file=path.name,
                            source_sha256=digest,
                        )
                    )

    if metrics != {EXPECTED_METRIC}:
        raise ValueError(f"Métricas no soportadas: {sorted(metrics)!r}")
    if len(plot_names) != 1:
        raise ValueError(f"Se esperaba un solo Plot name: {sorted(plot_names)!r}")
    if timezone_labels != {EXPECTED_TIMEZONE}:
        raise ValueError(f"Zonas horarias no soportadas: {sorted(timezone_labels)!r}")

    clean: list[Observation] = []
    overlap_duplicates_removed = 0
    conflicting_observations_excluded = 0
    conflict_examples: list[dict[str, Any]] = []
    conflict_count = 0

    for (_, _, ts_utc), group in sorted(observations.items(), key=lambda item: item[0]):
        values = {observation.value for observation in group}
        if len(values) > 1:
            conflict_count += 1
            conflicting_observations_excluded += len(group)
            if len(conflict_examples) < 50:
                conflict_examples.append(
                    {
                        "ts": iso_z(ts_utc),
                        "values": sorted(values),
                        "files": sorted({observation.source_file for observation in group}),
                    }
                )
            continue
        clean.append(group[0])
        overlap_duplicates_removed += len(group) - 1

    clean.sort(key=lambda observation: (observation.metric, observation.plot_name, observation.ts_utc))
    if not clean:
        raise ValueError("No quedaron observaciones válidas después de la limpieza")

    feature_rows: list[dict[str, Any]] = []
    previous: Observation | None = None
    for observation in clean:
        gap_sec: int | None = None
        delta_prev: Number | None = None
        pct_change: float | None = None
        if previous is not None:
            gap_sec = int((observation.ts_utc - previous.ts_utc).total_seconds())
            if 0 < gap_sec <= 30:
                delta_prev = observation.value - previous.value
                if previous.value != 0:
                    pct_change = round((delta_prev / previous.value) * 100, 6)

        feature_rows.append(
            {
                "row_index": len(feature_rows),
                "metric": observation.metric,
                "plot_name": observation.plot_name,
                "ts_utc": observation.ts_utc,
                "ts_bogota": observation.ts_bogota,
                "visible_stores": observation.value,
                "gap_sec": gap_sec,
                "delta_prev": delta_prev,
                "pct_change": pct_change,
                "date": observation.ts_bogota.date().isoformat(),
                "hour": observation.ts_bogota.hour,
                "day_of_week": observation.ts_bogota.isoweekday(),
                "is_weekend": observation.ts_bogota.isoweekday() >= 6,
                "source_file": observation.source_file,
                "source_sha256": observation.source_sha256,
            }
        )
        previous = observation

    gap_rows = [row for row in feature_rows if row["gap_sec"] is not None and row["gap_sec"] > 30]
    gap_items = [
        {
            "startTs": iso_z(feature_rows[row["row_index"] - 1]["ts_utc"]),
            "endTs": iso_z(row["ts_utc"]),
            "gapSec": row["gap_sec"],
        }
        for row in sorted(gap_rows, key=lambda row: row["gap_sec"], reverse=True)[:100]
    ]

    minute_groups: dict[datetime, list[Observation]] = defaultdict(list)
    for observation in clean:
        bucket = observation.ts_utc.replace(second=0, microsecond=0)
        minute_groups[bucket].append(observation)

    first_minute = min(minute_groups)
    last_minute = max(minute_groups)
    points: list[dict[str, Any]] = []
    cursor = first_minute
    while cursor <= last_minute:
        group = sorted(minute_groups.get(cursor, []), key=lambda observation: observation.ts_utc)
        if group:
            values = [observation.value for observation in group]
            point = {
                "ts": iso_z(cursor),
                "min": min(values),
                "avg": round(sum(values) / len(values), 6),
                "max": max(values),
                "last": group[-1].value,
                "samples": len(values),
            }
        else:
            point = {"ts": iso_z(cursor), "min": None, "avg": None, "max": None, "last": None, "samples": 0}
        points.append(point)
        cursor += timedelta(minutes=1)

    for previous_point, point in zip(points, points[1:]):
        if point["ts"] <= previous_point["ts"]:
            raise ValueError("La rejilla de minutos no es estrictamente creciente")
    for point in points:
        if not 0 <= point["samples"] <= 6:
            raise ValueError(f"Cantidad de muestras inválida: {point}")
        if point["samples"] == 0:
            if any(point[key] is not None for key in ("min", "avg", "max", "last")):
                raise ValueError(f"Minuto vacío con valores: {point}")
        elif not point["min"] <= point["avg"] <= point["max"]:
            raise ValueError(f"Agregado inválido: {point}")

    anomalies, anomaly_quality = detect_anomalies(feature_rows)
    anomaly_counts_by_date: dict[str, int] = defaultdict(int)
    for incident in anomalies:
        local_date = datetime.fromisoformat(incident["startTs"].replace("Z", "+00:00")).astimezone(BOGOTA).date()
        anomaly_counts_by_date[local_date.isoformat()] += 1

    clean_by_date: dict[str, list[Observation]] = defaultdict(list)
    for observation in clean:
        clean_by_date[observation.ts_bogota.date().isoformat()].append(observation)

    first_observation_ts = clean[0].ts_utc
    last_observation_exclusive = clean[-1].ts_utc + timedelta(seconds=10)
    days: list[dict[str, Any]] = []
    for day_text in sorted(clean_by_date):
        group = clean_by_date[day_text]
        local_date = date.fromisoformat(day_text)
        day_start = datetime.combine(local_date, time.min, tzinfo=BOGOTA).astimezone(UTC)
        next_day_start = day_start + timedelta(days=1)
        clipped_start = max(first_observation_ts, day_start)
        clipped_end = min(last_observation_exclusive, next_day_start)
        expected = expected_slots_between(clipped_start, clipped_end)
        values = [observation.value for observation in group]
        latest = max(group, key=lambda observation: observation.ts_utc)
        observed_minutes = len({observation.ts_utc.replace(second=0, microsecond=0) for observation in group})
        days.append(
            {
                "date": day_text,
                "dayOfWeek": local_date.isoweekday(),
                "isWeekend": local_date.isoweekday() >= 6,
                "samples": len(group),
                "observedMinutes": observed_minutes,
                "coverageRatio": round(len(group) / expected, 6) if expected else None,
                "average": round(sum(values) / len(values), 6),
                "min": min(values),
                "max": max(values),
                "last": latest.value,
                "lastTs": iso_z(latest.ts_utc),
                "anomalyCount": anomaly_counts_by_date[day_text],
            }
        )

    rejected = empty_values + invalid_values + negative_values
    reconciled = len(clean) + rejected + overlap_duplicates_removed + conflicting_observations_excluded
    if reconciled != raw_cells:
        raise ValueError(f"No reconcilian las filas: {reconciled} != {raw_cells}")

    expected_slots = expected_slots_between(first_observation_ts, last_observation_exclusive)
    duplicate_groups = [
        {"sha256": digest, "files": sorted(path.name for path in group)}
        for digest, group in sorted(hash_groups.items())
        if len(group) > 1
    ]
    quality = {
        "schemaVersion": 1,
        "files": {
            "total": len(files),
            "uniqueSha256": len(hash_groups),
            "duplicateFiles": len(files) - len(hash_groups),
            "duplicateGroups": duplicate_groups,
        },
        "schema": {
            "expectedMetric": EXPECTED_METRIC,
            "metrics": sorted(metrics),
            "plotNames": sorted(plot_names),
            "timezoneLabels": sorted(timezone_labels),
            "valuePrefixes": sorted(value_prefixes),
            "valueSuffixes": sorted(value_suffixes),
            "unexpectedColumnCounts": unexpected_column_counts,
        },
        "rows": {
            "rawCells": raw_cells,
            "valid": len(clean),
            "rejected": rejected,
            "emptyValues": empty_values,
            "invalidValues": invalid_values,
            "negativeValues": negative_values,
            "overlapDuplicatesRemoved": overlap_duplicates_removed,
            "conflictingObservationsExcluded": conflicting_observations_excluded,
        },
        "conflicts": {"count": conflict_count, "examples": conflict_examples},
        "gaps": {
            "count": len(gap_rows),
            "totalMissingSeconds": sum(max(0, row["gap_sec"] - 10) for row in gap_rows),
            "longestSeconds": max((row["gap_sec"] for row in gap_rows), default=0),
            "items": gap_items,
        },
        "coverage": {
            "expectedSlots": expected_slots,
            "observedSlots": len(clean),
            "ratio": round(len(clean) / expected_slots, 6) if expected_slots else None,
        },
        "anomalyDetection": anomaly_quality,
    }

    output_dir.mkdir(parents=True, exist_ok=True)
    audit_dir.mkdir(parents=True, exist_ok=True)
    plot_name = next(iter(plot_names))
    artifacts = {
        output_dir / "availability_1m.json": {
            "schemaVersion": 1,
            "metric": EXPECTED_METRIC,
            "plotName": plot_name,
            "timezone": "America/Bogota",
            "bucketSeconds": 60,
            "from": iso_z(first_minute),
            "to": iso_z(last_minute + timedelta(minutes=1)),
            "points": points,
        },
        output_dir / "daily_summaries.json": {
            "schemaVersion": 1,
            "timezone": "America/Bogota",
            "days": days,
        },
        output_dir / "anomalies.json": {
            "schemaVersion": 1,
            "method": anomaly_quality["method"],
            "fallbackReason": anomaly_quality["fallbackReason"],
            "anomalies": anomalies,
        },
        output_dir / "quality.json": quality,
    }
    for path, payload in artifacts.items():
        write_json(path, payload)

    audit_path = audit_dir / "availability_10s.csv"
    audit_columns = [
        "metric",
        "plot_name",
        "ts_utc",
        "ts_bogota",
        "visible_stores",
        "gap_sec",
        "delta_prev",
        "pct_change",
        "date",
        "hour",
        "day_of_week",
        "is_weekend",
        "source_file",
        "source_sha256",
    ]
    with audit_path.open("w", encoding="utf-8", newline="") as handle:
        writer = csv.DictWriter(handle, fieldnames=audit_columns)
        writer.writeheader()
        for row in feature_rows:
            writer.writerow(
                {
                    "metric": row["metric"],
                    "plot_name": row["plot_name"],
                    "ts_utc": iso_z(row["ts_utc"]),
                    "ts_bogota": row["ts_bogota"].isoformat(timespec="seconds"),
                    "visible_stores": row["visible_stores"],
                    "gap_sec": row["gap_sec"],
                    "delta_prev": row["delta_prev"],
                    "pct_change": row["pct_change"],
                    "date": row["date"],
                    "hour": row["hour"],
                    "day_of_week": row["day_of_week"],
                    "is_weekend": row["is_weekend"],
                    "source_file": row["source_file"],
                    "source_sha256": row["source_sha256"],
                }
            )

    print("\n=== botti ETL: resumen ===")
    print(f"Archivos: {len(files)} | hashes únicos: {len(hash_groups)} | duplicados: {len(files) - len(hash_groups)}")
    if len(files) != expected_files:
        print(f"ADVERTENCIA: se esperaban {expected_files} CSV y se encontraron {len(files)}")
    print(f"Celdas parseadas (sin archivos duplicados): {raw_cells}")
    print(f"Observaciones válidas finales: {len(clean)} | rechazadas: {rejected}")
    print(f"Overlaps eliminados: {overlap_duplicates_removed} | conflictos: {conflict_count}")
    print(f"Rango UTC: {iso_z(clean[0].ts_utc)} → {iso_z(clean[-1].ts_utc)}")
    print(f"Puntos 1 min: {len(points)} | gaps: {len(gap_rows)} | anomalías: {len(anomalies)}")
    print(f"Método anomalías: {anomaly_quality['method']} | pares eco: {anomaly_quality['dropReboundPairs']}")
    for path in [*artifacts.keys(), audit_path]:
        print(f"{path}: {path.stat().st_size:,} bytes")


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path, help="Carpeta con CSV crudos")
    parser.add_argument("--output", required=True, type=Path, help="Carpeta para JSON runtime")
    parser.add_argument("--audit-output", required=True, type=Path, help="Carpeta para auditoría local")
    parser.add_argument("--expected-files", type=int, default=202, help="Inventario esperado; solo genera advertencia")
    args = parser.parse_args()
    try:
        run_pipeline(args.input, args.output, args.audit_output, args.expected_files)
    except (OSError, ValueError) as exc:
        parser.exit(1, f"ETL ERROR: {exc}\n")


if __name__ == "__main__":
    main()
