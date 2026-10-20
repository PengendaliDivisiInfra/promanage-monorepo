// Metadata + formula description per mode daily target

import type { DailyTargetMode } from './daily-target-types';

export type ModeMeta = {
  value: DailyTargetMode;
  label: string;
  short: string;
  formula: string;
  variables: string;
  when: string;
  color: string;
};

export const MODE_META: ModeMeta[] = [
  {
    value: 'baseline',
    label: 'Baseline (Schedule Driven)',
    short: 'Bagi rata volume ke hari kerja',
    formula: 'target = volume / Σ(hari kerja)',
    variables: 'volume = total volume task | hari kerja = jumlah workday dalam range',
    when: 'Default paling sederhana. Cocok saat belum ada info kapasitas resource.',
    color: 'blue',
  },
  {
    value: 'capacity',
    label: 'Capacity (Capability Driven)',
    short: 'Target = kemampuan maksimal resource',
    formula: 'target = Σ(units × jam_kerja × efisiensi × produktivitas)',
    variables:
      'units = jumlah pekerja/alat | jam_kerja = work_hours_per_day | efisiensi = 0.85 (default) | produktivitas = unit/jam',
    when: 'Realistis. Pakai bila tahu kapasitas tenaga & alat per hari. Cocok saat task fully costed (AHSP assigned).',
    color: 'emerald',
  },
  {
    value: 'weighted',
    label: 'Weighted (Bobot Harian)',
    short: 'Bobot beda tiap hari (Jumat/Sabtu)',
    formula: 'target_t = (F_t / ΣF) × sisa_volume',
    variables:
      'F_t = bobot hari (Sen-Kam=1.0, Jum=0.8, Sab=1.2, Min=0) | ΣF = jumlah bobot hari tersisa',
    when: 'Adil untuk minggu dengan hari pendek (Jumat) atau lembur (Sabtu). Standar PUPR.',
    color: 'violet',
  },
  {
    value: 'recovery',
    label: 'Recovery (Burn-Down)',
    short: 'Kejar ketinggalan dengan sisa waktu',
    formula: 'target = sisa_volume / sisa_hari_kerja',
    variables:
      'sisa_volume = volume - Σ(actual sejauh ini) | sisa_hari = workday tersisa dari tanggal ini',
    when: 'Digunakan saat project sudah terlambat. Target naik otomatis untuk mengejar.',
    color: 'amber',
  },
];

export function getModeMeta(mode: DailyTargetMode): ModeMeta {
  return MODE_META.find((m) => m.value === mode) ?? MODE_META[0];
}