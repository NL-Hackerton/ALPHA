// File formats shared by the generator and the self-check: CSV columns and
// the conversion from noon report rows to program input units.

import type { BaselineRow } from "./fit.ts";
import type { NoonReport } from "./savings.ts";

export const BASELINE_COLUMNS = ["date", "distance_nm", "hours", "speed_kn", "beaufort", "me_fuel_t"] as const;
export const VOYAGE_COLUMNS = ["date_utc", "distance_nm", "hours", "speed_kn", "beaufort", "me_fuel_t"] as const;

/** A noon report row as written to CSV; `date` holds `date_utc` for voyage files. */
export type ReportRow = BaselineRow;

export function round(value: number, decimals: number): number {
  const scale = 10 ** decimals;
  return Math.round(value * scale) / scale;
}

export function toCsv(columns: readonly string[], rows: readonly ReportRow[]): string {
  const lines = [columns.join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.date,
        row.distance_nm.toFixed(1),
        row.hours.toFixed(1),
        row.speed_kn.toFixed(2),
        String(row.beaufort),
        row.me_fuel_t.toFixed(2),
      ].join(","),
    );
  }
  return lines.join("\n") + "\n";
}

export function parseCsv(text: string, columns: readonly string[]): ReportRow[] {
  const lines = text.split("\n").filter((line) => line.length > 0);
  if (lines[0] !== columns.join(",")) throw new Error(`unexpected CSV header: ${lines[0]}`);
  return lines.slice(1).map((line) => {
    const cells = line.split(",");
    if (cells.length !== columns.length) throw new Error(`unexpected CSV row: ${line}`);
    return {
      date: cells[0],
      distance_nm: Number(cells[1]),
      hours: Number(cells[2]),
      speed_kn: Number(cells[3]),
      beaufort: Number(cells[4]),
      me_fuel_t: Number(cells[5]),
    };
  });
}

/** CSV values carry exactly the program's resolution, so the rounding here is lossless. */
export function toProgramUnits(row: ReportRow): NoonReport {
  return {
    speed_centikn: Math.round(row.speed_kn * 100),
    hours_x10: Math.round(row.hours * 10),
    fuel_10kg: Math.round(row.me_fuel_t * 100),
    beaufort: row.beaufort,
  };
}

/** IMO numbers end in the last digit of Σ digit_i × (7 − i) over the first six digits. */
export function imoChecksumValid(imo: number): boolean {
  const digits = String(imo).padStart(7, "0").split("").map(Number);
  if (digits.length !== 7) return false;
  let sum = 0;
  for (let i = 0; i < 6; i++) sum += digits[i] * (7 - i);
  return sum % 10 === digits[6];
}
