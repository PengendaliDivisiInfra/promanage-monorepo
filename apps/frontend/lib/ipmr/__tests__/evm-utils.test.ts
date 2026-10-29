import { describe, it, expect } from 'vitest';
import { classifySpi, classifyCpi, classifyHealth, computePv } from '../evm-utils';

describe('EVM Utils - PMBOK Standard', () => {
  describe('classifySpi', () => {
    it('harus valid jika PV > 5% BAC', () => {
      const res = classifySpi(50, 40, 1000); // PV 40 adalah 4% dari BAC (1000). Harus invalid.
      expect(res.valid).toBe(false);
      expect(res.reason).toBe('early_stage');

      const res2 = classifySpi(60, 60, 1000); // PV 60 adalah 6% dari BAC. Harus valid.
      expect(res2.valid).toBe(true);
      expect(res2.value).toBe(1.0); // 60 / 60
    });

    it('harus gagal jika PV nol', () => {
      const res = classifySpi(100, 0, 1000);
      expect(res.valid).toBe(false);
      expect(res.reason).toBe('no_planned_value');
    });
  });

  describe('classifyCpi', () => {
    it('harus gagal jika AC tidak cukup (insufficient_actual_cost)', () => {
      const res = classifyCpi(100, 10); // AC 10% dari EV. Minimal 20%.
      expect(res.valid).toBe(false);
      expect(res.reason).toBe('insufficient_actual_cost');
    });

    it('harus mendeteksi outlier jika CPI > 1.5', () => {
      const res = classifyCpi(200, 100); // CPI 2.0 (Outlier)
      expect(res.valid).toBe(true);
      expect(res.reason).toBe('outlier');
    });
  });

  describe('computePv', () => {
    it('harus mengembalikan nilai penuh jika hari ini melewati finish_date', () => {
      const cost = 1000;
      const start = '2026-01-01';
      const finish = '2026-01-10';
      const today = new Date('2026-01-15').getTime();
      expect(computePv(cost, start, finish, today)).toBe(1000);
    });

    it('harus mengembalikan 0 jika hari ini sebelum start_date', () => {
      const today = new Date('2025-12-30').getTime();
      expect(computePv(1000, '2026-01-01', '2026-01-10', today)).toBe(0);
    });
  });

  describe('classifyHealth', () => {
    it('harus "not_started" jika progress dan expected sangat kecil', () => {
      expect(classifyHealth(2, 5, 0.1, 0.1)).toBe('not_started');
    });
    it('harus "critical" jika progress tertinggal > 15% dari expected', () => {
      expect(classifyHealth(40, 60, 0.5, 0.5)).toBe('critical');
    });
    it('harus "on_track" jika progress sesuai', () => {
      expect(classifyHealth(58, 60, 0.5, 0.5)).toBe('on_track');
    });
  });
});