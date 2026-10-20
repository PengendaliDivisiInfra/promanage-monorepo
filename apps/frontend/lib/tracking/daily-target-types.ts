// Daily Target - types

export type WorkDaysPattern = 'mon-fri' | 'mon-sat' | 'mon-sun' | 'custom';

export type ProjectDailyConfig = {
  projectId: string;
  workHoursPerDay: number;
  efficiencyFactor: number;
  workDaysPattern: WorkDaysPattern;
};

export type CalendarDay = {
  date: string; // ISO date YYYY-MM-DD
  isWorkDay: boolean;
  dayWeight: number;
  isHoliday: boolean;
  isWeatherDowntime: boolean;
  notes: string | null;
};

export type AssignmentInput = {
  resourceId: string;
  units: number;         // jumlah pekerja/alat
  productivityPerHour: number; // unit/jam
  workHoursEffective: number;  // jam efektif/hari
};

export type TaskDailyInput = {
  taskId: string;
  taskCode: string;
  name: string;
  volume: number | null;
  volumeUnit: string | null;
  startDate: string | null;
  finishDate: string | null;
  workDays: CalendarDay[];      // hari kerja dalam range
  assignments: AssignmentInput[]; // resource untuk task ini
};

export type DailyTargetRow = {
  taskId: string;
  targetDate: string;
  baselineVolume: number;
  capacityVolume: number;
  recoveryVolume: number;
  targetVolume: number;
  actualVolume: number | null;
  volumeUnit: string | null;
  source: 'baseline' | 'capacity' | 'recovery' | 'weighted';
};

export type DailyTargetMode = 'baseline' | 'capacity' | 'recovery' | 'weighted';

export type DailyMetrics = {
  taskId: string;
  targetDate: string;
  targetVolume: number;
  actualVolume: number;
  dailyVariance: number;     // actual - target
  dailyEfficiency: number | null; // (actual/target)*100
  volumeUnit: string | null;
};