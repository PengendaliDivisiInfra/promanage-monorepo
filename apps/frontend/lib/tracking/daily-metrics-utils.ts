// Utils untuk agregasi metrics harian per tanggal (untuk chart)

type Row = {
  target_date: string;
  target_volume: number | string;
  actual_volume: number | string | null;
};

export type DailySeries = {
  dates: string[];
  target: number[];
  actual: number[];
  variance: number[];
  efficiency: (number | null)[];
};

export function aggregateDailySeries(rows: Row[]): DailySeries {
  const byDate = new Map<string, { t: number; a: number }>();

  for (const r of rows) {
    const d = r.target_date;
    const cur = byDate.get(d) ?? { t: 0, a: 0 };
    cur.t += Number(r.target_volume) || 0;
    cur.a += Number(r.actual_volume) || 0;
    byDate.set(d, cur);
  }

  const dates = Array.from(byDate.keys()).sort();
  const target: number[] = [];
  const actual: number[] = [];
  const variance: number[] = [];
  const efficiency: (number | null)[] = [];

  for (const d of dates) {
    const v = byDate.get(d)!;
    target.push(Number(v.t.toFixed(4)));
    actual.push(Number(v.a.toFixed(4)));
    variance.push(Number((v.a - v.t).toFixed(4)));
    efficiency.push(v.t > 0 ? Number(((v.a / v.t) * 100).toFixed(2)) : null);
  }

  return { dates, target, actual, variance, efficiency };
}

// Cumulative untuk burn-down
export function cumulativeSeries(values: number[]): number[] {
  const out: number[] = [];
  let s = 0;
  for (const v of values) {
    s += v;
    out.push(Number(s.toFixed(4)));
  }
  return out;
}