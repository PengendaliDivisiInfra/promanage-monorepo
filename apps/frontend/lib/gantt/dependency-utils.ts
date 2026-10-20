import type { GanttTask, DependencyType } from './types';

// Parse dependency string: "T5" | "T5:SS" | "T5:FF" | "T5:SF" | "T5:FS"
export function parseDependency(dep: string): { taskCode: string; type: DependencyType; lag: number } {
  const parts = String(dep).split(':');
  const taskCode = parts[0];
  let type: DependencyType = 'FS';
  let lag = 0;
  if (parts[1]) {
    const t = parts[1].toUpperCase();
    if (t === 'SS' || t === 'FF' || t === 'SF' || t === 'FS') type = t;
    else {
      const n = parseInt(t, 10);
      if (!isNaN(n)) lag = n;
    }
  }
  if (parts[2]) {
    const n = parseInt(parts[2], 10);
    if (!isNaN(n)) lag = n;
  }
  return { taskCode, type, lag };
}

export const DEP_COLORS: Record<DependencyType, string> = {
  FS: '#3b82f6', // biru
  SS: '#10b981', // hijau
  FF: '#f59e0b', // kuning
  SF: '#a855f7', // ungu
};

export const DEP_LABELS: Record<DependencyType, string> = {
  FS: 'Finish-to-Start',
  SS: 'Start-to-Start',
  FF: 'Finish-to-Finish',
  SF: 'Start-to-Finish',
};

// Hitung titik anchor & path per dependency type
export type ArrowPoint = {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  color: string;
  isCritical: boolean;
  type: DependencyType;
};

export function computeArrowPath(
  from: { startX: number; endX: number; y: number },
  to: { startX: number; endX: number; y: number },
  type: DependencyType,
  depCritical: boolean,
  taskCritical: boolean,
): { path: string; color: string } {
  const color = depCritical && taskCritical ? '#dc2626' : DEP_COLORS[type];

  let fromX = from.endX;
  let toX = to.startX;

  if (type === 'SS') { fromX = from.startX; toX = to.startX; }
  else if (type === 'FF') { fromX = from.endX; toX = to.endX; }
  else if (type === 'SF') { fromX = from.startX; toX = to.endX; }

  const fromY = from.y;
  const toY = to.y;
  const offset = 12;

  let path: string;
  if (Math.abs(toY - fromY) < 4) {
    // Same row: horizontal arrow
    path = `M ${fromX} ${fromY} L ${toX} ${toY}`;
  } else if (toX > fromX + offset) {
    // Down-right: elbow
    path = `M ${fromX} ${fromY} L ${fromX + offset} ${fromY} L ${fromX + offset} ${toY - 6} L ${toX - 4} ${toY - 6} L ${toX - 4} ${toY}`;
  } else {
    // Back-loop
    path = `M ${fromX} ${fromY} L ${fromX + offset} ${fromY} L ${fromX + offset} ${toY - 6} L ${toX} ${toY - 6} L ${toX} ${toY}`;
  }

  return { path, color };
}