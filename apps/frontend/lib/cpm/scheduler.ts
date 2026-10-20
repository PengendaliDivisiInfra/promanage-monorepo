import type { CPMInputTask, CPMOutputTask, CPMResult, ConstraintType } from './types';

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function dateToOffset(dateStr: string, projectStart: Date): number {
  const d = new Date(dateStr);
  d.setHours(0, 0, 0, 0);
  const start = new Date(projectStart);
  start.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
}

export function offsetToDate(offset: number, projectStart: Date): string {
  const d = new Date(projectStart);
  d.setDate(d.getDate() + offset);
  return d.toISOString().split('T')[0];
}

// ============================================================================
// MAIN FUNCTION
// ============================================================================

export function calculateCPM(
  inputTasks: CPMInputTask[],
  projectStartDate: string
): CPMResult {
  // Validasi input
  if (inputTasks.length === 0) {
    return { ok: false, tasks: [], project_duration: 0, critical_path: [], error: 'No tasks provided' };
  }

  const projectStart = new Date(projectStartDate);
  const taskMap = new Map<string, CPMOutputTask>();
  const taskCodes = inputTasks.map(t => t.task_code);

  // Cek duplikasi task_code
  const uniqueCodes = new Set(taskCodes);
  if (uniqueCodes.size !== taskCodes.length) {
    const duplicates = taskCodes.filter((code, i) => taskCodes.indexOf(code) !== i);
    return { ok: false, tasks: [], project_duration: 0, critical_path: [], error: `Duplicate task_code found: ${duplicates.join(', ')}` };
  }

  // Validasi dependency existence
  for (const task of inputTasks) {
    if (task.dependencies) {
      for (const dep of task.dependencies) {
        if (!uniqueCodes.has(dep)) {
          return { ok: false, tasks: [], project_duration: 0, critical_path: [], error: `Task ${task.task_code} has invalid dependency: ${dep}` };
        }
      }
    }
  }

  // Initialize output tasks
  inputTasks.forEach(task => {
    taskMap.set(task.task_code, {
      ...task,
      early_start: 0,
      early_finish: 0,
      late_start: 0,
      late_finish: 0,
      total_slack: 0,
      free_slack: 0,
      is_critical: false,
    });
  });

  // ============================================================================
  // STEP 1: TOPOLOGICAL SORT (Cycle Detection)
  // ============================================================================
  const visited = new Set<string>();
  const visiting = new Set<string>();
  const sortedTasks: string[] = [];

  function visit(code: string) {
    if (visited.has(code)) return;
    if (visiting.has(code)) {
      throw new Error(`Cycle detected: task ${code} is part of a circular dependency`);
    }
    visiting.add(code);
    const task = taskMap.get(code);
    if (task && task.dependencies) {
      task.dependencies.forEach(dep => visit(dep));
    }
    visiting.delete(code);
    visited.add(code);
    sortedTasks.push(code);
  }

  try {
    taskCodes.forEach(code => visit(code));
  } catch (err: any) {
    return { ok: false, tasks: [], project_duration: 0, critical_path: [], error: err.message };
  }

  // ============================================================================
  // STEP 2: FORWARD PASS (ES & EF) with ALL CONSTRAINTS
  // ============================================================================
  sortedTasks.forEach(code => {
    const task = taskMap.get(code)!;
    let es = 0;

    // ES = max(EF of semua predecessor)
    if (task.dependencies && task.dependencies.length > 0) {
      task.dependencies.forEach(depCode => {
        const depTask = taskMap.get(depCode);
        if (depTask) es = Math.max(es, depTask.early_finish);
      });
    }

    // Apply Forward Constraints (yang mempengaruhi ES/EF maju)
    const offset = task.constraint_date ? dateToOffset(task.constraint_date, projectStart) : null;

    switch (task.constraint_type as ConstraintType) {
      case 'MSO': // Must Start On — paksa ES = offset
        if (offset !== null) es = offset;
        break;
      case 'MFO': // Must Finish On — paksa EF = offset, jadi ES = offset - duration
        if (offset !== null) es = offset - task.duration_days;
        break;
      case 'SNET': // Start No Earlier Than — ES minimal offset
        if (offset !== null) es = Math.max(es, offset);
        break;
      case 'FNET': // Finish No Earlier Than — EF minimal offset, jadi ES minimal offset - duration
        if (offset !== null) es = Math.max(es, offset - task.duration_days);
        break;
      case 'ASAP': // As Soon As Possible — default, no constraint
      case 'SNLT': // Start No Later Than — tidak mempengaruhi forward pass
      case 'FNLT': // Finish No Later Than — tidak mempengaruhi forward pass
      default:
        break;
    }

    task.early_start = es;
    task.early_finish = es + task.duration_days;
  });

  // Project Duration = EF maksimum
  const projectDuration = Math.max(...Array.from(taskMap.values()).map(t => t.early_finish), 0);

  // ============================================================================
  // STEP 3: BACKWARD PASS (LS & LF) with ALL CONSTRAINTS
  // ============================================================================
  const reverseSorted = [...sortedTasks].reverse();

  reverseSorted.forEach(code => {
    const task = taskMap.get(code)!;
    let lf = projectDuration;

    // LF = min(LS of semua successor)
    const successors = Array.from(taskMap.values()).filter(t => 
      t.dependencies && t.dependencies.includes(code)
    );

    if (successors.length > 0) {
      lf = Math.min(...successors.map(s => s.late_start));
    }

    // Apply Backward Constraints (yang mempengaruhi LS/LF mundur)
    const offset = task.constraint_date ? dateToOffset(task.constraint_date, projectStart) : null;

    switch (task.constraint_type as ConstraintType) {
      case 'MSO': // Must Start On — paksa LS = offset
        if (offset !== null) lf = offset + task.duration_days;
        break;
      case 'MFO': // Must Finish On — paksa LF = offset
        if (offset !== null) lf = offset;
        break;
      case 'SNLT': // Start No Later Than — LS maksimal offset
        if (offset !== null) lf = Math.min(lf, offset + task.duration_days);
        break;
      case 'FNLT': // Finish No Later Than — LF maksimal offset
        if (offset !== null) lf = Math.min(lf, offset);
        break;
      case 'ASAP':
      case 'SNET':
      case 'FNET':
      default:
        break;
    }

    task.late_finish = lf;
    task.late_start = lf - task.duration_days;
  });

  // ============================================================================
  // STEP 4: SLACK & CRITICAL PATH
  // ============================================================================
  const criticalPath: string[] = [];
  const EPSILON = 0.0001; // Toleransi untuk floating point

  Array.from(taskMap.values()).forEach(task => {
    task.total_slack = task.late_start - task.early_start;
    task.is_critical = Math.abs(task.total_slack) < EPSILON;

    // Free Slack = min(ES successor) - EF task
    const successors = Array.from(taskMap.values()).filter(t => 
      t.dependencies && t.dependencies.includes(task.task_code)
    );

    if (successors.length > 0) {
      const minSuccES = Math.min(...successors.map(s => s.early_start));
      task.free_slack = minSuccES - task.early_finish;
    } else {
      task.free_slack = projectDuration - task.early_finish;
    }

    if (task.is_critical) {
      criticalPath.push(task.task_code);
    }
  });

  return {
    ok: true,
    tasks: Array.from(taskMap.values()),
    project_duration: projectDuration,
    critical_path: criticalPath.sort(),
  };
}