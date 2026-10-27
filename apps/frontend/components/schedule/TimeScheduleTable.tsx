'use client';

import { useMemo } from 'react';
import type { ScheduleData, ScheduleRow, WeekInfo } from '@/lib/scurve/build-schedule';

interface Props {
  data: ScheduleData;
  zoom: 'week' | 'biweek' | 'month';
  showSCurve?: boolean;
}

const WEEK_WIDTH: Record<'week' | 'biweek' | 'month', number> = {
  week: 28,
  biweek: 48,
  month: 64,
};

const ROW_HEIGHT = 28;
const HEADER_HEIGHT = 52;
const LEFT_WIDTH = 380;
const Y_AXIS_WIDTH = 56;

function fmtPct(v: number): string {
  if (v <= 0) return '';
  if (v < 0.01) return '';
  return v.toFixed(2);
}

function renderBarCell(value: number) {
  if (value <= 0) return <div className="h-full w-full" />;
  const opacity = Math.min(0.85, Math.max(0.15, value / 25));
  return (
    <div
      className="h-full w-full flex items-center justify-center text-[9px] font-medium text-emerald-900"
      style={{ backgroundColor: 'rgba(16, 185, 129, ' + opacity + ')' }}
    >
      {fmtPct(value)}
    </div>
  );
}

function groupWeeks(weeks: WeekInfo[], zoom: 'week' | 'biweek' | 'month'): WeekInfo[][] {
  if (zoom === 'week') return weeks.map(function (w) { return [w]; });
  const groups: WeekInfo[][] = [];
  if (zoom === 'biweek') {
    for (let i = 0; i < weeks.length; i += 2) {
      groups.push(weeks.slice(i, i + 2));
    }
  } else {
    let cur: WeekInfo[] = [];
    let curMonth = '';
    weeks.forEach(function (w) {
      if (w.monthLabel !== curMonth && cur.length > 0) {
        groups.push(cur);
        cur = [];
      }
      curMonth = w.monthLabel;
      cur.push(w);
    });
    if (cur.length > 0) groups.push(cur);
  }
  return groups;
}

function renderCumulativeRow(
  label: string,
  values: number[],
  weekGroups: WeekInfo[][],
  cellW: number,
  toneClass: string,
  isCumulative: boolean
) {
  return (
    <div className={'flex border-t border-border/60 text-[10px] ' + toneClass} style={{ height: ROW_HEIGHT }}>
      <div className="flex-shrink-0 border-r border-border px-2 flex items-center font-medium" style={{ width: LEFT_WIDTH }}>
        {label}
      </div>
      {weekGroups.map(function (grp, i) {
        const value = isCumulative
          ? (grp[grp.length - 1] && values[grp[grp.length - 1].index] != null ? values[grp[grp.length - 1].index] : 0)
          : grp.reduce(function (sum, w) { return sum + (values[w.index] || 0); }, 0);
        return (
          <div
            key={label + '-' + i}
            className="flex-shrink-0 border-r border-border/40 flex items-center justify-center tabular-nums text-[9px]"
            style={{ width: cellW }}
          >
            {value > 0 ? value.toFixed(2) : ''}
          </div>
        );
      })}
    </div>
  );
}

export function TimeScheduleTable({ data, zoom, showSCurve = false }: Props) {
  const cellW = WEEK_WIDTH[zoom];
  const weekGroups = useMemo(function () { return groupWeeks(data.weeks, zoom); }, [data.weeks, zoom]);
  const totalTimelineW = weekGroups.length * cellW;
  const rowsH = data.rows.length * ROW_HEIGHT;

  // S-Curve overlay points
  const curve = useMemo(function () {
    if (!showSCurve) return null;
    const weekToGroupIdx: number[] = [];
    weekGroups.forEach(function (grp, gi) {
      grp.forEach(function (w) { weekToGroupIdx[w.index] = gi; });
    });

    function point(wi: number, pct: number) {
      const gi = weekToGroupIdx[wi] != null ? weekToGroupIdx[wi] : 0;
      const x = gi * cellW + cellW / 2;
      const y = rowsH * (1 - pct / 100);
      return { x: x, y: y, pct: pct };
    }

    const planPoints = (data.planCumulative || []).map(function (pct, wi) { return point(wi, pct); });
    const actualPoints = (data.actualCumulative || []).map(function (pct, wi) { return point(wi, pct); });

    return { planPoints: planPoints, actualPoints: actualPoints };
  }, [showSCurve, data.planCumulative, data.actualCumulative, weekGroups, cellW, rowsH]);

  if (data.rows.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
        Belum ada task dengan tanggal. Tambahkan start &amp; finish date di Task Sheet.
      </div>
    );
  }

  return (
    <div className="flex rounded-lg border bg-white overflow-hidden">
      {/* Main scrollable area */}
      <div className="flex-1 overflow-x-auto relative">
        <div style={{ minWidth: LEFT_WIDTH + totalTimelineW }} className="relative">
          {/* Header tier 1: Bulan */}
          <div className="flex border-b border-border bg-muted/30 sticky top-0 z-20" style={{ height: 28 }}>
            <div className="flex-shrink-0 border-r border-border" style={{ width: LEFT_WIDTH }}>
              <div className="grid grid-cols-4 h-full text-[10px] font-semibold uppercase text-muted-foreground">
                <div className="px-2 flex items-center border-r border-border">No</div>
                <div className="px-2 flex items-center border-r border-border">Uraian Pekerjaan</div>
                <div className="px-2 flex items-center border-r border-border justify-end">Vol / Sat</div>
                <div className="px-2 flex items-center justify-end">Bobo (%)</div>
              </div>
            </div>
            {data.monthGroups.map(function (mg, i) {
              return (
                <div
                  key={'mg-' + i}
                  className="flex-shrink-0 flex items-center justify-center border-r border-border text-[10px] font-semibold uppercase tracking-wide text-foreground/70"
                  style={{ width: mg.span * cellW }}
                >
                  {mg.label}
                </div>
              );
            })}
          </div>

          {/* Header tier 2: Minggu */}
          <div className="flex border-b border-border bg-muted/20 sticky top-[28px] z-20" style={{ height: 24 }}>
            <div className="flex-shrink-0 border-r border-border" style={{ width: LEFT_WIDTH }} />
            {weekGroups.map(function (grp, i) {
              return (
                <div
                  key={'wg-' + i}
                  className="flex-shrink-0 flex flex-col items-center justify-center border-r border-border text-[9px] leading-tight text-muted-foreground"
                  style={{ width: grp.length * cellW }}
                >
                  <span className="tabular-nums">{grp[0].label.split(' - ')[0]}</span>
                </div>
              );
            })}
          </div>

          {/* Task rows */}
          {data.rows.map(function (row, rowIdx) {
            const isSum = row.isSummary;
            const indent = (row.outlineLevel - 1) * 12;
            const groupedPct = weekGroups.map(function (grp) {
              let sum = 0;
              grp.forEach(function (w) { sum += row.weeklyPct[w.index] || 0; });
              return sum;
            });

            return (
              <div
                key={row.task.id}
                className={
                  'flex border-b border-border/60 transition-colors ' +
                  (isSum ? 'bg-muted/30 font-semibold' : 'hover:bg-muted/20')
                }
                style={{ height: ROW_HEIGHT }}
              >
                <div className="flex-shrink-0 border-r border-border grid grid-cols-4 text-[10px]" style={{ width: LEFT_WIDTH }}>
                  <div className="px-2 border-r border-border/60 tabular-nums text-muted-foreground flex items-center">
                    {rowIdx + 1}
                  </div>
                  <div
                    className="px-2 border-r border-border/60 truncate flex items-center"
                    style={{ paddingLeft: 8 + indent }}
                    title={row.task.name}
                  >
                    {row.task.name}
                  </div>
                  <div className="px-2 border-r border-border/60 text-right tabular-nums text-muted-foreground flex items-center justify-end">
                    {row.task.volume ? String(row.task.volume) : '-'}
                    {row.task.unit ? ' ' + row.task.unit : ''}
                  </div>
                  <div className="px-2 text-right tabular-nums flex items-center justify-end">
                    {isSum ? '-' : row.bobo.toFixed(3)}
                  </div>
                </div>

                {groupedPct.map(function (v, i) {
                  return (
                    <div
                      key={'c-' + rowIdx + '-' + i}
                      className="flex-shrink-0 border-r border-border/40 h-full"
                      style={{ width: cellW }}
                    >
                      {renderBarCell(v)}
                    </div>
                  );
                })}
              </div>
            );
          })}

          {/* Cumulative rows */}
          {renderCumulativeRow('Rencana (%)', data.planWeekly || [], weekGroups, cellW, 'bg-blue-500/10 text-blue-800', false)}
          {renderCumulativeRow('Rencana Kumulatif', data.planCumulative || [], weekGroups, cellW, 'bg-blue-500/20 text-blue-900 font-semibold', true)}
          {renderCumulativeRow('Realisasi (%)', data.actualWeekly || [], weekGroups, cellW, 'bg-emerald-500/10 text-emerald-800', false)}
          {renderCumulativeRow('Realisasi Kumulatif', data.actualCumulative || [], weekGroups, cellW, 'bg-emerald-500/20 text-emerald-900 font-semibold', true)}

          {/* S-Curve OVERLAY (SVG) */}
          {showSCurve && curve && (
            <svg
              className="absolute pointer-events-none z-10 print:block"
              style={{
                top: HEADER_HEIGHT,
                left: LEFT_WIDTH,
                width: totalTimelineW,
                height: rowsH,
              }}
              viewBox={'0 0 ' + totalTimelineW + ' ' + rowsH}
              preserveAspectRatio="none"
            >
              {/* Plan curve (blue) */}
              {curve.planPoints.length > 1 && (
                <polyline
                  points={curve.planPoints.map(function (p) { return p.x + ',' + p.y; }).join(' ')}
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              )}
              {/* Actual curve (emerald) */}
              {curve.actualPoints.length > 1 && (
                <polyline
                  points={curve.actualPoints.map(function (p) { return p.x + ',' + p.y; }).join(' ')}
                  fill="none"
                  stroke="#10B981"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              )}
              {/* Nodes: plan */}
              {curve.planPoints.map(function (p, i) {
                return p.pct > 0 ? (
                  <circle key={'p' + i} cx={p.x} cy={p.y} r="3" fill="#2563EB" />
                ) : null;
              })}
              {/* Session 31: Milestone markers 10% */}
              {[10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(function (pct) {
                // Cari index pertama di planCumulative yang >= pct
                let foundIdx = -1;
                for (let ii = 0; ii < (curve?.planPoints?.length || 0); ii++) {
                  if ((curve?.planPoints?.[ii]?.pct || 0) >= pct) {
                    foundIdx = ii;
                    break;
                  }
                }
                if (foundIdx < 0) return null;
                const p = curve?.planPoints?.[foundIdx]; if (!p) return null;
                return (
                  <g key={'ms' + pct}>
                    <line
                      x1={p.x} y1={p.y - 8}
                      x2={p.x} y2={p.y + 8}
                      stroke="#2563EB"
                      strokeWidth="1.5"
                    />
                    <text
                      x={p.x + 4}
                      y={p.y + 3}
                      fontSize="9"
                      fill="#1e40af"
                      fontWeight="600"
                    >
                      {pct}%
                    </text>
                  </g>
                );
              })}              {/* Nodes: actual */}
              {curve.actualPoints.map(function (p, i) {
                return p.pct > 0 ? (
                  <circle key={'a' + i} cx={p.x} cy={p.y} r="3" fill="#10B981" />
                ) : null;
              })}
            </svg>
          )}
        </div>
      </div>

      {/* Right Y-axis (sticky, non-scroll) */}
      {showSCurve && (
        <div
          className="flex-shrink-0 border-l border-border bg-white relative"
          style={{ width: Y_AXIS_WIDTH }}
        >
          {/* Header spacer */}
          <div style={{ height: HEADER_HEIGHT }} className="border-b border-border bg-muted/30">
            <div className="text-[9px] text-muted-foreground text-center pt-2 font-semibold uppercase">
              Kurva S
            </div>
          </div>
          {/* Y labels + grid ticks aligned with rows */}
          <div style={{ height: rowsH }} className="relative">
            {[100, 75, 50, 25, 0].map(function (pct) {
              const topPct = 100 - pct;
              return (
                <div
                  key={pct}
                  className="absolute left-0 right-0 flex items-center"
                  style={{ top: topPct + '%', transform: 'translateY(-50%)' }}
                >
                  <div className="flex-1 border-t border-border/40" />
                  <span className="text-[9px] tabular-nums text-muted-foreground px-1 bg-white font-medium">
                    {pct}%
                  </span>
                </div>
              );
            })}
          </div>
          {/* Footer spacer */}
          <div style={{ height: 4 * ROW_HEIGHT }} className="border-t border-border" />
        </div>
      )}
    </div>
  );
}