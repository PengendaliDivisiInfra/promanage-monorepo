'use client';

import { useState, useMemo } from 'react';
import { TimeScheduleTable } from './TimeScheduleTable';
import type { ScheduleData } from '@/lib/scurve/build-schedule';
import { Button } from '@/components/ui/button';
import { Download, Printer, Search } from 'lucide-react';
import { toast } from 'sonner';

interface Props {
  data: ScheduleData;
  projectName: string;
}

type Zoom = 'week' | 'biweek' | 'month';

export function TimeScheduleClient({ data, projectName }: Props) {
  const [zoom, setZoom] = useState<Zoom>('week');
  const [filterSummary, setFilterSummary] = useState(false);
  const [search, setSearch] = useState('');
  const [showSCurve, setShowSCurve] = useState(true);

  // Apply filter
  const filteredData = useMemo<ScheduleData>(function () {
    let rows = data.rows;
    if (filterSummary) rows = rows.filter(function (r) { return !r.isSummary; });
    if (search) {
      const q = search.toLowerCase();
      rows = rows.filter(function (r) { return r.task.name.toLowerCase().includes(q); });
    }
    return { ...data, rows: rows };
  }, [data, filterSummary, search]);

  // Export CSV
  function handleExport() {
    if (filteredData.rows.length === 0) {
      toast.info('Tidak ada data untuk export');
      return;
    }
    const header = ['No', 'WBS', 'Uraian', 'Sat', 'Vol', 'Bobo (%)'];
    filteredData.weeks.forEach(function (w) {
      header.push(w.label);
    });
    const lines = [header.map(function (h) { return '"' + h + '"'; }).join(',')];

    filteredData.rows.forEach(function (row, i) {
      const cells = [
        String(i + 1),
        row.task.wbs || '',
        row.task.name,
        row.task.unit || '',
        row.task.volume != null ? String(row.task.volume) : '',
        row.isSummary ? '' : row.bobo.toFixed(3),
      ];
      filteredData.weeks.forEach(function (w) {
        const v = row.weeklyPct[w.index] || 0;
        cells.push(v > 0 ? v.toFixed(2) : '');
      });
      lines.push(cells.map(function (c) {
        return '"' + String(c).replace(/"/g, '""') + '"';
      }).join(','));
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'time-schedule-' + new Date().toISOString().slice(0, 10) + '.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV ter-download');
  }

  // Print
  function handlePrint() {
    window.print();
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-white p-3 print:hidden">
        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground">Zoom:</span>
          <div className="flex rounded-md border">
            {(['week', 'biweek', 'month'] as Zoom[]).map(function (z) {
              return (
                <button
                  key={z}
                  type="button"
                  onClick={function () { setZoom(z); }}
                  className={
                    'px-3 py-1 text-xs font-medium transition-colors ' +
                    (zoom === z
                      ? 'bg-primary text-primary-foreground'
                      : 'hover:bg-muted')
                  }
                >
                  {z === 'week' ? 'Minggu' : z === 'biweek' ? '2 Minggu' : 'Bulan'}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex items-center gap-1.5 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={filterSummary}
            onChange={function (e) { setFilterSummary(e.target.checked); }}
          />
          <span>Sembunyikan summary</span>
        </label>

        <label className="flex items-center gap-1.5 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={showSCurve}
            onChange={function (e) { setShowSCurve(e.target.checked); }}
          />
          <span className="text-blue-700 font-medium">Overlay S-Curve</span>
        </label>

        <div className="relative flex-1 min-w-[200px] max-w-[300px]">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={function (e) { setSearch(e.target.value); }}
            placeholder="Cari uraian pekerjaan..."
            className="w-full rounded-md border pl-7 pr-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-ring/30"
          />
        </div>

        <span className="text-xs text-muted-foreground tabular-nums ml-auto">
          {filteredData.rows.length} / {data.rows.length} task
        </span>

        <Button size="sm" variant="outline" onClick={handleExport}>
          <Download className="mr-1.5 h-3.5 w-3.5" />
          Export CSV
        </Button>
        <Button size="sm" variant="outline" onClick={handlePrint}>
          <Printer className="mr-1.5 h-3.5 w-3.5" />
          Print
        </Button>
      </div>

      {/* Info bar */}
      <div className="flex items-center justify-between text-xs text-muted-foreground print:block">
        <div>
          <span className="font-medium text-foreground">Time Schedule</span> · {projectName}
        </div>
        <div className="tabular-nums">
          {data.projectStart} → {data.projectFinish} · {data.weeks.length} minggu
        </div>
      </div>

      {/* Table */}
      <div className="print:overflow-visible">
        <TimeScheduleTable data={filteredData} zoom={zoom} showSCurve={showSCurve} />
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-[10px] text-muted-foreground print:hidden">
        <span>Legend:</span>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-6 rounded" style={{ backgroundColor: 'rgba(16, 185, 129, 0.15)' }} />
          <span>Ringan (&lt;5%)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-6 rounded" style={{ backgroundColor: 'rgba(16, 185, 129, 0.5)' }} />
          <span>Sedang (10-20%)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="h-3 w-6 rounded" style={{ backgroundColor: 'rgba(16, 185, 129, 0.85)' }} />
          <span>Berat (&gt;20%)</span>
        </div>
      </div>
    </div>
  );
}
