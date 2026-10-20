export type ZoomLevel = 'day' | 'week' | 'month';

export const ZOOM_CONFIG: Record<ZoomLevel, { dayWidth: number; label: string }> = {
  day: { dayWidth: 40, label: 'Hari' },
  week: { dayWidth: 15, label: 'Minggu' },
  month: { dayWidth: 6, label: 'Bulan' },
};

export function getDatesInRange(startDate: string, endDate: string): Date[] {
  const start = new Date(startDate);
  const end = new Date(endDate);
  const dates: Date[] = [];
  const current = new Date(start);
  while (current <= end) {
    dates.push(new Date(current));
    current.setDate(current.getDate() + 1);
  }
  return dates;
}

export function daysBetween(a: Date, b: Date): number {
  const ms = b.getTime() - a.getTime();
  return Math.round(ms / (1000 * 60 * 60 * 24));
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function formatDateLabel(date: Date, zoom: ZoomLevel): string {
  const d = date.getDate();
  const m = MONTHS_SHORT[date.getMonth()];
  const y = date.getFullYear();
  const dayOfWeek = date.getDay();

  if (zoom === 'day') {
    return `${String(d).padStart(2, '0')} ${m}`;
  }
  if (zoom === 'week') {
    // Tampilkan tanggal hanya jika Senin atau tanggal 1
    if (d === 1) return `${d} ${m}`;
    if (dayOfWeek === 1) return String(d);
    return '';
  }
  // Month view
  if (d === 1) return `${m} ${y}`;
  return '';
}

export function formatTooltipDate(date: Date): string {
  const d = String(date.getDate()).padStart(2, '0');
  const m = MONTHS_SHORT[date.getMonth()];
  const y = date.getFullYear();
  return `${d} ${m} ${y}`;
}