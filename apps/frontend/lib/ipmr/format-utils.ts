// ============================================================
// Format utilities untuk IPMR display
// ============================================================

/**
 * Humanize reason code dari SPI/CPI classifier supaya tampil rapi
 * di card summary dan tabel (konsisten di seluruh tab IPMR).
 */
export function humanizeIndexReason(reason: string | null): string {
  if (!reason) return 'N/A';
  switch (reason) {
    case 'no_budget':
      return 'N/A - no budget';
    case 'no_planned_value':
      return 'N/A - belum ada PV';
    case 'no_actual_cost':
      return 'N/A - belum ada AC';
    case 'no_earned_value':
      return 'N/A - belum ada EV';
    case 'early_stage':
      return 'Early stage (<5% BAC)';
    case 'insufficient_actual_cost':
      return 'AC < 20% EV';
    case 'outlier':
      return 'Outlier (cek data)';
    default:
      return 'N/A';
  }
}

/**
 * Range threshold label untuk header halaman Narrative.
 */
export function narrativeThresholdNote(): string {
  return 'Threshold: Warning jika SPI/CPI < 0.90 atau > 1.10 - Critical jika < 0.85 atau > 1.15';
}

/**
 * Min tanggal target selesai untuk form narrative: max(today, awal bulan depan dari month_key).
 * Return format YYYY-MM-DD.
 */
export function minTargetResolutionDate(monthKey: string): string {
  const parts = (monthKey || '').split('-').map(Number);
  const y = parts[0] || new Date().getFullYear();
  const m = parts[1] || (new Date().getMonth() + 1);
  // m = bulan 1..12; JS Date month = 0..11. Awal bulan depan = new Date(y, m, 1)
  const nextMonthStart = new Date(y, m, 1);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const min = nextMonthStart > today ? nextMonthStart : today;
  const yy = min.getFullYear();
  const mm = String(min.getMonth() + 1).padStart(2, '0');
  const dd = String(min.getDate()).padStart(2, '0');
  return yy + '-' + mm + '-' + dd;
}