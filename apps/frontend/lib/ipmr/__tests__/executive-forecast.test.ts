import { describe, it, expect, vi, beforeEach } from 'vitest';

const mockDb: {
  project: any;
  tasks: any[];
  snapshots: any[];
} = {
  project: null,
  tasks: [],
  snapshots: [],
};

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => ({
    from: (table: string) => {
      if (table === 'projects') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: mockDb.project }),
            }),
          }),
        };
      }
      if (table === 'tasks') {
        return {
          select: () => ({
            eq: async () => ({ data: mockDb.tasks }),
          }),
        };
      }
      if (table === 'evm_snapshots') {
        return {
          select: () => ({
            eq: () => ({
              order: async () => ({ data: mockDb.snapshots }),
            }),
          }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null }),
          }),
        }),
      };
    },
  }),
}));

import { buildExecutiveForecastData } from '../build-executive-forecast';

describe('buildExecutiveForecastData (PMBOK EAC / ETC / VAC / TCPI)', () => {
  beforeEach(() => {
    mockDb.project = {
      id: 'proj-1',
      name: 'Bendungan SDA Test',
      code: 'SDA-001',
      company_name: 'PT Infrastruktur Nusantara',
      project_start: '2020-01-01',
      project_finish: '2020-12-31',
    };
    mockDb.snapshots = [];
  });

  it('menghitung seluruh varian EAC, ETC, VAC, TCPI dengan akurat dan mengecualikan summary task', async () => {
    mockDb.tasks = [
      { id: 'sum-1', is_summary: true, cost: 999999, actual_cost: 999999, progress_pct: 100, start_date: '2020-01-01', finish_date: '2020-06-01' },
      { id: 't-1', is_summary: false, cost: 1000, actual_cost: 700, progress_pct: 50, start_date: '2020-01-01', finish_date: '2020-06-01' },
      { id: 't-2', is_summary: false, cost: 1000, actual_cost: 550, progress_pct: 50, start_date: '2020-01-01', finish_date: '2020-06-01' },
    ];

    const res = await buildExecutiveForecastData('proj-1');
    expect(res).not.toBeNull();

    // BAC=2000, PV=2000, EV=1000, AC=1250 -> SPI=0.5, CPI=0.8
    expect(res!.current.bac).toBe(2000);
    expect(res!.current.pv).toBe(2000);
    expect(res!.current.ev).toBe(1000);
    expect(res!.current.ac).toBe(1250);
    expect(res!.current.sv).toBe(-1000);
    expect(res!.current.cv).toBe(-250);
    expect(res!.current.spi).toBe(0.5);
    expect(res!.current.cpi).toBe(0.8);

    // Primary EAC (BAC / CPI) = 2000 / 0.8 = 2500; ETC = 1250; VAC = -500
    expect(res!.current.eac_primary).toBe(2500);
    expect(res!.current.etc_primary).toBe(1250);
    expect(res!.current.vac_primary).toBe(-500);

    // 3 Varian EAC
    const vCpi = res!.variants.find((v) => v.method === 'cpi')!;
    const vAtyp = res!.variants.find((v) => v.method === 'atypical')!;
    const vComp = res!.variants.find((v) => v.method === 'composite')!;
    expect(vCpi.eac).toBe(2500);
    expect(vAtyp.eac).toBe(2250);
    expect(vComp.eac).toBe(3750);

    // TCPI
    expect(res!.current.tcpi_bac).toBe(1.333);
    expect(res!.current.tcpi_eac).toBe(0.8);
    expect(res!.current.tcpi_schedule_adjusted).toBe(2.667);

    // Data quality & watermark
    expect(res!.meta.data_quality).toBe('complete');
    expect(res!.meta.watermark).toBe('APPROVED');
  });

  it('aman terhadap division-by-zero saat proyek baru mulai (AC = 0, PV < 5% BAC)', async () => {
    mockDb.tasks = [
      { id: 't-1', is_summary: false, cost: 2000, actual_cost: 0, progress_pct: 10, start_date: '2099-01-01', finish_date: '2099-12-31' },
    ];

    const res = await buildExecutiveForecastData('proj-1');
    expect(res).not.toBeNull();
    expect(res!.current.spi_valid).toBe(false);
    expect(res!.current.cpi_valid).toBe(false);
    expect(res!.current.spi).toBeNull();
    expect(res!.current.cpi).toBeNull();
    expect(res!.current.eac_primary).toBeNull();
    expect(res!.meta.watermark).toBe('UNVERIFIED_COST_DATA');
  });

  it('mengembalikan TCPI_BAC = null saat biaya aktual sudah melampaui BAC (AC >= BAC)', async () => {
    mockDb.tasks = [
      { id: 't-1', is_summary: false, cost: 2000, actual_cost: 2500, progress_pct: 60, start_date: '2020-01-01', finish_date: '2020-06-01' },
    ];

    const res = await buildExecutiveForecastData('proj-1');
    expect(res).not.toBeNull();
    expect(res!.current.tcpi_bac).toBeNull();
    expect(res!.current.tcpi_schedule_adjusted).toBeNull();
    expect(res!.current.vac_primary).toBeLessThan(0);
  });
});