import {
  Chart as ChartJS,
  defaults,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';

/**
 * PM_CHART_DEFAULTS_V1
 * Import file ini SEKALI di app/layout.tsx untuk apply defaults premium.
 *   import '@/lib/charts/chart-defaults';
 */

// Register komponen Chart.js sebelum set defaults
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
  Filler,
);

// ============ Helper: safe nested setter ============
function setNested(root: any, path: string, value: any) {
  const parts = path.split('.');
  let cur = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    if (!cur[key] || typeof cur[key] !== 'object') cur[key] = {};
    cur = cur[key];
  }
  cur[parts[parts.length - 1]] = value;
}

// ============ Font & Color ============
defaults.font.family = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto';
defaults.font.size = 11;
defaults.color = 'rgb(148 163 184)';

// ============ Tooltip Premium ============
setNested(defaults, 'plugins.tooltip.backgroundColor', 'rgba(15, 23, 42, 0.95)');
setNested(defaults, 'plugins.tooltip.borderColor', 'rgba(148, 163, 184, 0.25)');
setNested(defaults, 'plugins.tooltip.borderWidth', 1);
setNested(defaults, 'plugins.tooltip.padding', 10);
setNested(defaults, 'plugins.tooltip.cornerRadius', 8);
setNested(defaults, 'plugins.tooltip.titleFont', { size: 11, weight: 'bold' });
setNested(defaults, 'plugins.tooltip.bodyFont', { size: 11 });
setNested(defaults, 'plugins.tooltip.displayColors', true);
setNested(defaults, 'plugins.tooltip.boxPadding', 4);

// ============ Legend ============
setNested(defaults, 'plugins.legend.labels.usePointStyle', true);
setNested(defaults, 'plugins.legend.labels.boxWidth', 8);
setNested(defaults, 'plugins.legend.labels.boxHeight', 8);
setNested(defaults, 'plugins.legend.labels.padding', 12);

// ============ Scales (safe nested — Chart.js v4 lazy-init) ============
setNested(defaults, 'scales.linear.grid.color', 'rgba(148, 163, 184, 0.06)');
setNested(defaults, 'scales.linear.grid.drawTicks', false);
setNested(defaults, 'scales.linear.border.display', false);
setNested(defaults, 'scales.category.grid.color', 'rgba(148, 163, 184, 0.04)');
setNested(defaults, 'scales.category.border.display', false);

// ============ Line & Point Elements ============
setNested(defaults, 'elements.line.tension', 0.35);
setNested(defaults, 'elements.line.borderWidth', 2.5);
setNested(defaults, 'elements.point.radius', 0);
setNested(defaults, 'elements.point.hoverRadius', 6);
setNested(defaults, 'elements.point.hoverBorderWidth', 2);
setNested(defaults, 'elements.point.hoverBackgroundColor', '#fff');

export {};