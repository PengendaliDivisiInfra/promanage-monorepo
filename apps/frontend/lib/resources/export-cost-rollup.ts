'use client';

export type CostRollupRow = {
  code: string;
  name: string;
  category: string;
  units: number;
  unit: string;
  rate: number;
  total: number;
};

export function exportCostRollup(rows: CostRollupRow[], projectName: string) {
  const header = ['Code', 'Name', 'Category', 'Units', 'Unit', 'Rate', 'Total'];
  const lines = [header.join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.code,
        '"' + r.name.replace(/"/g, '""') + '"',
        r.category,
        r.units,
        r.unit,
        r.rate,
        r.total,
      ].join(',')
    );
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cost-rollup-' + projectName.replace(/\s+/g, '-') + '.csv';
  a.click();
  URL.revokeObjectURL(url);
}