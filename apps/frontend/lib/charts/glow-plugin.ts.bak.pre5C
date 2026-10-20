import type { Chart, Plugin } from 'chart.js';

/**
 * PM_GLOW_PLUGIN_V2
 * 1. Efek glow neon pada garis chart (dari borderColor dataset).
 * 2. Auto-gradient fill untuk dataset dengan `fill: true`.
 * 3. Auto point hover glow untuk dataset aktif.
 *
 * Cara pakai di komponen chart:
 *   import { pmGlowPlugin } from '@/lib/charts/glow-plugin';
 *   <Line data={data} options={options} plugins={[pmGlowPlugin]} />
 */

function hexToRgba(hex: string, alpha: number): string {
  if (!hex || typeof hex !== 'string') return `rgba(148,163,184,${alpha})`;
  // Handle #RGB, #RRGGBB, rgb(), rgba()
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

    // Simpan state
    (chart as any).$pmGlowState = {
      shadowColor: ctx.shadowColor,
      shadowBlur: ctx.shadowBlur,
    };

    // 1. Auto-gradient fill untuk dataset dengan fill: true
    if (chartArea) {
      chart.data.datasets.forEach((ds: any) => {
        if (!ds.fill) return;
        const bc = ds.borderColor;
        if (!bc || typeof bc !== 'string') return;
        // Skip kalau backgroundColor sudah gradient (user-defined)
        if (ds.backgroundColor && typeof ds.backgroundColor === 'object') return;
        const gradient = ctx.createLinearGradient(
          0, chartArea.top,
          0, chartArea.bottom
        );
        gradient.addColorStop(0, hexToRgba(bc, 0.28));
        gradient.addColorStop(0.6, hexToRgba(bc, 0.06));
        gradient.addColorStop(1, hexToRgba(bc, 0));
        ds.backgroundColor = gradient;
      });
    }

    // 2. Glow untuk dataset aktif (borderColor pertama yang tidak transparan)
    const activeBorder = chart.data.datasets
      .map((ds) => ds.borderColor as string)
      .find((c) => c && c !== 'transparent');
    if (activeBorder) {
      ctx.shadowColor = activeBorder;
      ctx.shadowBlur = 14;
    }
  },

  afterDatasetsDraw(chart: Chart) {
    const ctx = chart.ctx;
    const prev = (chart as any).$pmGlowState;
    if (prev) {
      ctx.shadowColor = prev.shadowColor;
      ctx.shadowBlur = prev.shadowBlur;
    }
  },
};