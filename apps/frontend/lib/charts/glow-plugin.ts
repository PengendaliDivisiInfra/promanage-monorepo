import type { Chart, Plugin } from 'chart.js';

/**
 * PM_GLOW_PLUGIN_V3
 * 1. Neon glow per brief: drop-shadow(0 0 8px rgba(0,240,255,0.6))
 * 2. Auto-gradient fill untuk dataset fill:true
 * 3. Compatible dengan chart-defaults (PM_CHART_DEFAULTS_V1)
 */

function hexToRgba(hex: string, alpha: number): string {
  if (!hex || typeof hex !== 'string') return `rgba(148,163,184,${alpha})`;
  if (hex.startsWith('rgb')) {
    return hex.replace(/rgba?\(([^)]+)\)/, (_, inner) => {
      const parts = inner.split(',').map((s: string) => s.trim());
      return `rgba(${parts[0]}, ${parts[1]}, ${parts[2]}, ${alpha})`;
    });
  }
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const pmGlowPlugin: Plugin<'line'> = {
  id: 'pmGlow',

  beforeDatasetsDraw(chart: Chart) {
    const ctx = chart.ctx;
    const chartArea = chart.chartArea;

    (chart as any).$pmGlowState = {
      shadowColor: ctx.shadowColor,
      shadowBlur: ctx.shadowBlur,
      shadowOffsetX: (ctx as any).shadowOffsetX,
      shadowOffsetY: (ctx as any).shadowOffsetY,
    };

    // 1. Auto-gradient fill untuk dataset fill:true
    if (chartArea) {
      chart.data.datasets.forEach((ds: any) => {
        if (!ds.fill) return;
        const bc = ds.borderColor;
        if (!bc || typeof bc !== 'string') return;
        if (ds.backgroundColor && typeof ds.backgroundColor === 'object') return;
        const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
        gradient.addColorStop(0, hexToRgba(bc, 0.30));
        gradient.addColorStop(0.5, hexToRgba(bc, 0.08));
        gradient.addColorStop(1, hexToRgba(bc, 0));
        ds.backgroundColor = gradient;
      });
    }

    // 2. Neon glow per brief (0 0 8px dengan 60% alpha)
    const activeBorder = chart.data.datasets
      .map((ds) => ds.borderColor as string)
      .find((c) => c && c !== 'transparent');
    if (activeBorder) {
      ctx.shadowColor = hexToRgba(activeBorder, 0.6);
      ctx.shadowBlur = 8;
      (ctx as any).shadowOffsetX = 0;
      (ctx as any).shadowOffsetY = 0;
    }
  },

  afterDatasetsDraw(chart: Chart) {
    const ctx = chart.ctx;
    const prev = (chart as any).$pmGlowState;
    if (prev) {
      ctx.shadowColor = prev.shadowColor;
      ctx.shadowBlur = prev.shadowBlur;
      (ctx as any).shadowOffsetX = prev.shadowOffsetX;
      (ctx as any).shadowOffsetY = prev.shadowOffsetY;
    }
  },
};