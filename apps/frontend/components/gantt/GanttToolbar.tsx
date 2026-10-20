'use client';

import { Calendar as CalendarIcon, Maximize2, Eye, EyeOff, FileImage, FileText, Loader2, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { ZoomLevel } from '@/lib/gantt/types';
import { ZOOM_CONFIG } from '@/lib/gantt/types';

type Props = {
  zoom: ZoomLevel;
  onZoomChange: (z: ZoomLevel) => void;
  onScrollToday: () => void;
  onFitScreen: () => void;
  showCritical: boolean;
  onToggleCritical: () => void;
  showBaseline: boolean;
  onToggleBaseline: () => void;
  showResources: boolean;
  onToggleResources: () => void;
  hasBaseline: boolean;
  priorityFilter: string;
  onPriorityFilterChange: (v: string) => void;
  onExportPng: () => void;
  onExportPdf: () => void;
  isExporting: boolean;
  onAutoSchedule: () => void;
  isAutoScheduling: boolean;
};

export function GanttToolbar({
  zoom, onZoomChange, onScrollToday, onFitScreen,
  showCritical, onToggleCritical,
  showBaseline, onToggleBaseline,
  showResources, onToggleResources,
  hasBaseline,
  priorityFilter,
  onPriorityFilterChange,
  onExportPng,
  onExportPdf,
  isExporting,
  onAutoSchedule,
  isAutoScheduling,
}: Props) {
  const levels: ZoomLevel[] = ['day', 'week', 'month', 'quarter'];

  return (
    <div className="flex items-center justify-between flex-wrap gap-2 px-3 py-2 bg-white border rounded-lg">
      {/* LEFT: Zoom */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-gray-500 font-medium">Zoom</span>
        <div className="inline-flex rounded-md border overflow-hidden">
          {levels.map((level) => (
            <button
              key={level}
              type="button"
              onClick={() => onZoomChange(level)}
              className={cn(
                'px-3 py-1.5 text-xs font-medium transition-colors border-r last:border-r-0',
                zoom === level
                  ? 'bg-blue-600 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-50',
              )}
            >
              {ZOOM_CONFIG[level].label}
            </button>
          ))}
        </div>
      </div>

      {/* RIGHT: Actions */}
      <div className="flex items-center gap-1.5 flex-wrap">
        <Button variant="outline" size="sm" onClick={onScrollToday} title="Scroll ke hari ini">
          <CalendarIcon className="h-3.5 w-3.5 mr-1" />
          Hari Ini
        </Button>

        <Button variant="outline" size="sm" onClick={onFitScreen} title="Fit ke layar">
          <Maximize2 className="h-3.5 w-3.5 mr-1" />
          Fit
        </Button>

        <div className="border-l mx-1 h-6" />

        {/* PM_GANTT_AUTOSCHEDULE_V1: Auto-Schedule button */}
        <Button
          variant="default"
          size="sm"
          onClick={onAutoSchedule}
          disabled={isAutoScheduling}
          title="Auto-schedule: propagate FS + SS dependencies"
          className="bg-emerald-600 hover:bg-emerald-700 text-white"
        >
          {isAutoScheduling ? (
            <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
          ) : (
            <Wand2 className="h-3.5 w-3.5 mr-1" />
          )}
          Auto-Schedule
        </Button>

        <div className="border-l mx-1 h-6" />

        <Button
          variant={showCritical ? 'default' : 'outline'}
          size="sm"
          onClick={onToggleCritical}
          title="Toggle jalur kritis"
        >
          {showCritical ? <Eye className="h-3.5 w-3.5 mr-1" /> : <EyeOff className="h-3.5 w-3.5 mr-1" />}
          Kritis
        </Button>

        <Button
          variant={showBaseline ? 'default' : 'outline'}
          size="sm"
          onClick={onToggleBaseline}
          disabled={!hasBaseline}
          title={hasBaseline ? 'Toggle baseline' : 'Baseline belum tersedia'}
        >
          {showBaseline ? <Eye className="h-3.5 w-3.5 mr-1" /> : <EyeOff className="h-3.5 w-3.5 mr-1" />}
          Baseline
        </Button>

        <Button
          variant={showResources ? 'default' : 'outline'}
          size="sm"
          onClick={onToggleResources}
          title="Toggle resources"
        >
          {showResources ? <Eye className="h-3.5 w-3.5 mr-1" /> : <EyeOff className="h-3.5 w-3.5 mr-1" />}
          Resource
        </Button>

        <div className="border-l mx-1 h-6" />

        {/* Priority filter */}
        <select
          value={priorityFilter}
          onChange={(e) => onPriorityFilterChange(e.target.value)}
          className="text-xs border rounded px-2 py-1.5 bg-white"
          title="Filter prioritas"
        >
          <option value="all">Semua Prioritas</option>
          <option value="urgent">Urgent</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        {/* Export */}
        <Button
          variant="outline"
          size="sm"
          onClick={onExportPng}
          disabled={isExporting}
          title="Export PNG"
        >
          {isExporting ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <FileImage className="h-3.5 w-3.5 mr-1" />}
          PNG
        </Button>
        <Button
          variant="outline"
          size="sm"
          onClick={onExportPdf}
          disabled={isExporting}
          title="Export PDF (A3 landscape)"
        >
          {isExporting ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <FileText className="h-3.5 w-3.5 mr-1" />}
          PDF
        </Button>
      </div>
    </div>
  );
}