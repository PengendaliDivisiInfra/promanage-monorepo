import { describe, it, expect } from 'vitest';
import { calculateProduktivitas, buildInputFromAlat } from '../produktivitas';

describe('calculateProduktivitas (SE DJBK 47/SE/Dk/2026)', () => {
  it('menghitung produktivitas excavator dengan akurat', () => {
    // Q = (0.8 * 60 * 0.8 * 0.83) / 0.5 = 63.744 -> 63.74 m3/jam
    const res = calculateProduktivitas({
      kategori: 'excavator',
      kapasitas_bucket: 0.8,
      fill_factor: 0.8,
      efisiensi: 0.83,
      cycle_time_menit: 0.5,
    });
    expect(res.q_final).toBe(63.74);
    expect(res.satuan).toBe('m3/jam');
  });

  it('menghitung dump truck secara dimensional konsisten (V ton / D ton/m3 -> m3/jam)', () => {
    // V = 6 ton, D = 1.5 ton/m3 -> 4 m3/siklus; Q = (4 * 60 * 0.83) / 20 = 9.96 m3/jam
    const res = calculateProduktivitas({
      kategori: 'dump_truck',
      dump_volume: 6,
      density: 1.5,
      efisiensi: 0.83,
      cycle_time_menit: 20,
    });
    expect(res.q_final).toBe(9.96);
    expect(res.satuan).toBe('m3/jam');
    expect(res.details.find((d) => d.label.includes('Kapasitas Muat'))?.unit).toBe('ton');
  });

  it('mempertahankan overlap_width = 0 pada buildInputFromAlat', () => {
    const inp = buildInputFromAlat({
      kategori: 'motor_grader',
      overlap_width: 0,
    } as any);
    expect(inp.overlap_width).toBe(0);
  });
});