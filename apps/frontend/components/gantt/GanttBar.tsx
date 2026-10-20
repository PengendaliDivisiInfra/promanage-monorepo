'use client';

import { useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { BAR_COLORS } from '@/lib/gantt/types';
import { ResourceAvatars } from './ResourceAvatars';

type Props = {
  leftPx: number;
  widthPx: number;
  progress: number;
  isSummary: boolean;
  isCritical: boolean;
  isMilestone: boolean;
  isSelected: boolean;
  isDragging: boolean;
  isSaving: boolean;
  baselineLeftPx?: number | null;
  baselineWidthPx?: number | null;
  actualLeftPx?: number | null;
  actualWidthPx?: number | null;
  label?: string;
  showLabel: boolean;
  onMouseDown?: (e: React.MouseEvent) => void;
  onResizeStart?: (e: React.MouseEvent, side: 'left' | 'right') => void;
  onClick?: () => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onDoubleClick?: () => void;
  resourceSummary?: string | null;
};

// PM_GANTT_TOOLTIP_V2: Auto-flip positioning constants
const TOOLTIP_WIDTH_EST = 260;
const TOOLTIP_HEIGHT_EST = 140;
const TOOLTIP_OFFSET = 14;
const VIEWPORT_PADDING = 8;

export function GanttBar({
  leftPx,
  widthPx,
  progress,
  isSummary,
  isCritical,
  isMilestone,
  isSelected,
  isDragging,
  isSaving,
  baselineLeftPx,
  baselineWidthPx,
  label,
  showLabel,
  actualLeftPx,
  actualWidthPx,
  onMouseDown,
  onResizeStart,
  onClick,
  onContextMenu,
  onDoubleClick,
  resourceSummary,
}: Props) {
  const [showTooltip, setShowTooltip] = useState(false);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  const computeTooltipPosition = (cursorX: number, cursorY: number) => {
    if (typeof window === 'undefined') {
      return { x: cursorX + TOOLTIP_OFFSET, y: cursorY + TOOLTIP_OFFSET };
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = tooltipRef.current?.offsetWidth || TOOLTIP_WIDTH_EST;
    const h = tooltipRef.current?.offsetHeight || TOOLTIP_HEIGHT_EST;

    let x = cursorX + TOOLTIP_OFFSET;
    let y = cursorY + TOOLTIP_OFFSET;

    if (x + w + VIEWPORT_PADDING > vw) x = cursorX - w - TOOLTIP_OFFSET;
    if (y + h + VIEWPORT_PADDING > vh) y = cursorY - h - TOOLTIP_OFFSET;

    x = Math.max(VIEWPORT_PADDING, Math.min(x, vw - w - VIEWPORT_PADDING));
    y = Math.max(VIEWPORT_PADDING, Math.min(y, vh - h - VIEWPORT_PADDING));
    return { x, y };
  };

  const onMouseMove = (e: React.MouseEvent) => {
    setTooltipPos(computeTooltipPosition(e.clientX, e.clientY));
  };

  // Milestone: diamond
  if (isMilestone) {
    const size = 14;
    return (
      <div
        onMouseDown={onMouseDown}
        onContextMenu={onContextMenu}
        onClick={onClick}
        onDoubleClick={onDoubleClick}
        className={cn(
          'absolute transition-transform hover:scale-125 z-20',
          isSelected && 'ring-2 ring-blue-400',
          isDragging && 'shadow-2xl',
          isSaving && 'opacity-50'
        )}
        style={{
          left: leftPx - size / 2,
          top: '50%',
          transform: 'translateY(-50%) rotate(45deg)',
          width: size,
          height: size,
          backgroundColor: BAR_COLORS.milestone.fill,
          border: '1px solid ' + BAR_COLORS.milestone.border,
          cursor: 'grab',
        }}
        title={label}
      />
    );
  }

  // Summary: black bar dengan end caps
  if (isSummary) {
    return (
      <div
        onMouseDown={onMouseDown}
        onContextMenu={onContextMenu}
        onClick={onClick}
        onDoubleClick={onDoubleClick}
        className={cn(
          'absolute z-20',
          isSelected && 'ring-2 ring-blue-400 ring-offset-1',
          isSaving && 'opacity-50'
        )}
        style={{
          left: leftPx,
          top: '50%',
          transform: 'translateY(-50%)',
          width: Math.max(widthPx, 6),
          height: 10,
          cursor: 'pointer',
        }}
        title={label}
      >
        <div
          className="absolute inset-x-0"
          style={{ top: 0, bottom: 0, background: BAR_COLORS.summary.fill }}
        />
        <div
          style={{
            position: 'absolute', left: -2, top: 10, width: 0, height: 0,
            borderLeft: '5px solid transparent',
            borderRight: '5px solid transparent',
            borderTop: '6px solid ' + BAR_COLORS.summary.fill,
          }}
        />
        <div
          style={{
            position: 'absolute', right: -2, top: 10, width: 0, height: 0,
            borderLeft: '5px solid transparent',
            borderRight: '5px solid transparent',
            borderTop: '6px solid ' + BAR_COLORS.summary.fill,
          }}
        />
        {showLabel && widthPx >= 80 && (
          <span
            className="absolute -top-4 left-0 text-[10px] font-semibold text-gray-800 truncate pointer-events-none"
            style={{ maxWidth: widthPx }}
          >
            {label}
          </span>
        )}
      </div>
    );
  }

  // Actual bar (Session 31)
  const actualBar =
    actualLeftPx != null && actualWidthPx != null && actualWidthPx > 0 ? (
      <div
        className="absolute z-10 pointer-events-none"
        style={{
          left: actualLeftPx,
          top: 'calc(50% + 8px)',
          width: Math.max(actualWidthPx, 4),
          height: 4,
          backgroundColor: 'rgba(225, 29, 72, 0.85)',
          border: '1px solid rgba(190, 18, 60, 0.9)',
          borderRadius: 2,
        }}
      />
    ) : null;

  const barBackground = isCritical
    ? 'linear-gradient(90deg, #DC2626 0%, #FF3B30 100%)'
    : 'linear-gradient(90deg, #0EA5E9 0%, #06B6D4 100%)';

  return (
    <>
      {actualBar}

      {/* Baseline ghost (dashed) */}
      {baselineLeftPx != null && baselineWidthPx != null && baselineWidthPx > 0 && (
        <div
          className="absolute z-10 pointer-events-none"
          style={{
            left: baselineLeftPx,
            top: '50%',
            transform: 'translateY(-50%)',
            width: Math.max(baselineWidthPx, 4),
            height: 6,
            border: '1px dashed ' + BAR_COLORS.baseline.border,
            backgroundColor: 'transparent',
            opacity: 0.6,
          }}
        />
      )}

      {/* Main bar */}
      <div
        onMouseDown={onMouseDown}
        onContextMenu={onContextMenu}
        onClick={onClick}
        onDoubleClick={onDoubleClick}
        onMouseEnter={() => setShowTooltip(true)}
        onMouseLeave={() => {
          setShowTooltip(false);
          setTooltipPos(null);
        }}
        onMouseMove={onMouseMove}
        data-critical={isCritical ? 'true' : undefined}
        className={cn(
          'pm-gantt-bar absolute z-20 rounded-md transition-all hover:brightness-110',
          isSelected && 'ring-2 ring-blue-400',
          isDragging && 'shadow-2xl opacity-90',
          isSaving && 'opacity-50'
        )}
        style={{
          left: leftPx,
          top: '50%',
          transform: 'translateY(-50%)',
          width: Math.max(widthPx, 4),
          height: 18,
          background: barBackground,
          border: 'none',
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.25)',
          cursor: 'grab',
        }}
        title={label}
      >
        <div
          className="h-full bg-black/35 absolute left-0 top-0"
          style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
        />
        {showLabel && widthPx >= 60 && (
          <span className="absolute inset-0 flex items-center justify-center px-1 text-[10px] font-medium text-white truncate pointer-events-none">
            {progress > 0 ? `${progress}%` : ''}
          </span>
        )}
        <div
          className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/40 z-30"
          onMouseDown={(e) => {
            e.stopPropagation();
            onResizeStart?.(e, 'left');
          }}
          title="Drag untuk ubah tanggal mulai"
        />
        <div
          className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white/40 z-30"
          onMouseDown={(e) => {
            e.stopPropagation();
            onResizeStart?.(e, 'right');
          }}
          title="Drag untuk ubah tanggal selesai"
        />
      </div>

      {/* PM_GANTT_AVATARS_V1: resource stack di kanan bar (hanya jika lebar cukup) */}
      {widthPx >= 80 && (
        <div
          className="absolute top-1/2 -translate-y-1/2 z-20"
          style={{ left: leftPx + widthPx - 4 }}
        >
          <ResourceAvatars summary={resourceSummary} maxVisible={3} />
        </div>
      )}

      {/* PM_GANTT_TOOLTIP_V2 */}
      {showTooltip && tooltipPos && (
        <div
          ref={tooltipRef}
          className="pm-gantt-tooltip"
          style={{
            left: tooltipPos.x,
            top: tooltipPos.y,
            position: 'fixed',
          }}
          role="tooltip"
        >
          <div className="pm-gantt-tooltip__title">{label || 'Task'}</div>
          <div className="pm-gantt-tooltip__row">
            <span className="pm-gantt-tooltip__label">Progress</span>
            <span className="pm-gantt-tooltip__value">{progress}%</span>
          </div>
          <div className="pm-gantt-tooltip__row">
            <span className="pm-gantt-tooltip__label">Durasi</span>
            <span className="pm-gantt-tooltip__value">{Math.round(widthPx / 30)}d</span>
          </div>
          {isCritical && (
            <div className="pm-gantt-tooltip__row">
              <span className="pm-gantt-tooltip__label">Status</span>
              <span className="pm-gantt-tooltip__value pm-gantt-tooltip__value--critical">
                CRITICAL PATH
              </span>
            </div>
          )}
        </div>
      )}
    </>
  );
}