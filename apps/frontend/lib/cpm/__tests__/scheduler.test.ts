import { describe, it, expect } from 'vitest';
import { calculateCPM } from '../scheduler';
import type { CPMInputTask } from '../types';

const PROJECT_START = '2026-01-01';

// Helper untuk membuat task dengan cepat
function t(
  code: string,
  duration: number,
  deps: string[] = [],
  constraint_type?: string,
  constraint_date?: string
): CPMInputTask {
  return {
    id: code,
    task_code: code,
    duration_days: duration,
    dependencies: deps,
    constraint_type,
    constraint_date,
  };
}

describe('CPM Scheduler', () => {
  // ============================================================
  // 1. BASIC CASES
  // ============================================================
  describe('Basic Cases', () => {
    it('should handle empty task list', () => {
      const result = calculateCPM([], PROJECT_START);
      expect(result.ok).toBe(false);
      expect(result.error).toContain('No tasks');
    });

    it('should handle single task', () => {
      const result = calculateCPM([t('A', 5)], PROJECT_START);
      expect(result.ok).toBe(true);
      expect(result.tasks[0].early_start).toBe(0);
      expect(result.tasks[0].early_finish).toBe(5);
      expect(result.tasks[0].late_start).toBe(0);
      expect(result.tasks[0].late_finish).toBe(5);
      expect(result.tasks[0].total_slack).toBe(0);
      expect(result.tasks[0].is_critical).toBe(true);
      expect(result.project_duration).toBe(5);
      expect(result.critical_path).toEqual(['A']);
    });
  });

  // ============================================================
  // 2. FORWARD PASS (ES & EF)
  // ============================================================
  describe('Forward Pass', () => {
    it('should calculate ES/EF for linear dependencies', () => {
      const tasks = [t('A', 3), t('B', 2, ['A']), t('C', 4, ['B'])];
      const result = calculateCPM(tasks, PROJECT_START);

      expect(result.ok).toBe(true);
      const map = Object.fromEntries(result.tasks.map(x => [x.task_code, x]));

      expect(map.A.early_start).toBe(0);
      expect(map.A.early_finish).toBe(3);
      expect(map.B.early_start).toBe(3);
      expect(map.B.early_finish).toBe(5);
      expect(map.C.early_start).toBe(5);
      expect(map.C.early_finish).toBe(9);
      expect(result.project_duration).toBe(9);
    });

    it('should handle parallel tasks with merge point', () => {
      //     B(5)
      //    /    \
      // A(2)    D(1)  -> E(3)
      //    \    /
      //     C(3)
      const tasks = [
        t('A', 2),
        t('B', 5, ['A']),
        t('C', 3, ['A']),
        t('D', 1, ['B', 'C']),
        t('E', 3, ['D']),
      ];
      const result = calculateCPM(tasks, PROJECT_START);
      const map = Object.fromEntries(result.tasks.map(x => [x.task_code, x]));

      // A selesai di 2. B mulai 2, selesai 7. C mulai 2, selesai 5.
      // D mulai di max(7, 5) = 7, selesai 8. E mulai 8, selesai 11.
      expect(map.B.early_finish).toBe(7);
      expect(map.C.early_finish).toBe(5);
      expect(map.D.early_start).toBe(7);
      expect(map.D.early_finish).toBe(8);
      expect(map.E.early_finish).toBe(11);
      expect(result.project_duration).toBe(11);
    });
  });

  // ============================================================
  // 3. BACKWARD PASS (LS & LF)
  // ============================================================
  describe('Backward Pass', () => {
    it('should calculate LS/LF correctly for linear chain', () => {
      const tasks = [t('A', 3), t('B', 2, ['A']), t('C', 4, ['B'])];
      const result = calculateCPM(tasks, PROJECT_START);
      const map = Object.fromEntries(result.tasks.map(x => [x.task_code, x]));

      // Semua task critical, jadi LS=ES dan LF=EF
      expect(map.A.late_start).toBe(0);
      expect(map.A.late_finish).toBe(3);
      expect(map.B.late_start).toBe(3);
      expect(map.B.late_finish).toBe(5);
      expect(map.C.late_start).toBe(5);
      expect(map.C.late_finish).toBe(9);
    });

    it('should calculate slack correctly for parallel tasks', () => {
      //     B(5)
      //    /    \
      // A(2)    D(1)
      //    \    /
      //     C(3)
      const tasks = [
        t('A', 2),
        t('B', 5, ['A']),
        t('C', 3, ['A']),
        t('D', 1, ['B', 'C']),
      ];
      const result = calculateCPM(tasks, PROJECT_START);
      const map = Object.fromEntries(result.tasks.map(x => [x.task_code, x]));

      // Total duration = 8 (via A -> B -> D)
      // C selesai di 5, tapi baru dibutuhkan di 7 => slack C = 2
      expect(map.A.is_critical).toBe(true);
      expect(map.B.is_critical).toBe(true);
      expect(map.C.is_critical).toBe(false);
      expect(map.C.total_slack).toBe(2);
      expect(map.D.is_critical).toBe(true);
    });
  });

  // ============================================================
  // 4. CONSTRAINT HANDLING
  // ============================================================
  describe('Constraint Handling', () => {
    it('MSO — should force exact start date', () => {
      // Project start 2026-01-01, task MSO on 2026-01-11 (offset 10)
      const tasks = [t('A', 5, [], 'MSO', '2026-01-11')];
      const result = calculateCPM(tasks, PROJECT_START);
      expect(result.tasks[0].early_start).toBe(10);
      expect(result.tasks[0].early_finish).toBe(15);
    });

    it('MFO — should force exact finish date', () => {
      // Task durasi 5, MFO pada offset 20 => ES = 15
      const tasks = [t('A', 5, [], 'MFO', '2026-01-21')];
      const result = calculateCPM(tasks, PROJECT_START);
      expect(result.tasks[0].early_start).toBe(15);
      expect(result.tasks[0].early_finish).toBe(20);
    });

    it('SNET — should push start to minimum date', () => {
      // Task A durasi 3, task B SNET pada offset 10
      const tasks = [t('A', 3), t('B', 2, ['A'], 'SNET', '2026-01-11')];
      const result = calculateCPM(tasks, PROJECT_START);
      const map = Object.fromEntries(result.tasks.map(x => [x.task_code, x]));

      // A selesai di 3, tapi SNET memaksa B mulai >= 10
      expect(map.B.early_start).toBe(10);
      expect(map.B.early_finish).toBe(12);
    });

    it('FNET — should push finish to minimum date', () => {
      // Task durasi 2, FNET pada offset 15 => ES >= 13
      const tasks = [t('A', 2, [], 'FNET', '2026-01-16')];
      const result = calculateCPM(tasks, PROJECT_START);
      expect(result.tasks[0].early_start).toBe(13);
      expect(result.tasks[0].early_finish).toBe(15);
    });

    it('FNLT — should limit finish date on backward pass', () => {
      // Task durasi 3, FNLT pada offset 20 => LF <= 20
      const tasks = [t('A', 3), t('B', 5, ['A'], 'FNLT', '2026-01-21')];
      const result = calculateCPM(tasks, PROJECT_START);
      const map = Object.fromEntries(result.tasks.map(x => [x.task_code, x]));
      expect(map.B.late_finish).toBeLessThanOrEqual(20);
    });
  });

  // ============================================================
  // 5. CYCLE DETECTION
  // ============================================================
  describe('Cycle Detection', () => {
    it('should detect direct cycle', () => {
      const tasks = [t('A', 3, ['B']), t('B', 2, ['A'])];
      const result = calculateCPM(tasks, PROJECT_START);
      expect(result.ok).toBe(false);
      expect(result.error).toContain('Cycle detected');
    });

    it('should detect indirect cycle', () => {
      const tasks = [t('A', 3, ['C']), t('B', 2, ['A']), t('C', 4, ['B'])];
      const result = calculateCPM(tasks, PROJECT_START);
      expect(result.ok).toBe(false);
      expect(result.error).toContain('Cycle detected');
    });

    it('should detect self-dependency', () => {
      const tasks = [t('A', 3, ['A'])];
      const result = calculateCPM(tasks, PROJECT_START);
      expect(result.ok).toBe(false);
      expect(result.error).toContain('Cycle detected');
    });
  });

  // ============================================================
  // 6. ERROR HANDLING
  // ============================================================
  describe('Error Handling', () => {
    it('should reject duplicate task_code', () => {
      const tasks = [t('A', 3), t('A', 2)];
      const result = calculateCPM(tasks, PROJECT_START);
      expect(result.ok).toBe(false);
      expect(result.error).toContain('Duplicate');
    });

    it('should reject invalid dependency', () => {
      const tasks = [t('A', 3, ['Z'])];
      const result = calculateCPM(tasks, PROJECT_START);
      expect(result.ok).toBe(false);
      expect(result.error).toContain('invalid dependency');
    });
  });

  // ============================================================
  // 7. CRITICAL PATH
  // ============================================================
  describe('Critical Path', () => {
    it('should identify correct critical path', () => {
      //     B(5) critical
      //    /    \
      // A(2)    D(1) critical
      //    \    /
      //     C(3)
      const tasks = [
        t('A', 2),
        t('B', 5, ['A']),
        t('C', 3, ['A']),
        t('D', 1, ['B', 'C']),
      ];
      const result = calculateCPM(tasks, PROJECT_START);
      expect(result.critical_path).toContain('A');
      expect(result.critical_path).toContain('B');
      expect(result.critical_path).toContain('D');
      expect(result.critical_path).not.toContain('C');
    });
  });
});