// ============================================================================
// POMPA HEAD LOSS - Type Definitions (Fase 8.h)
// Referensi: Darcy-Weisbach + Swamee-Jain friction factor
// ============================================================================

// ============================================================================
// INPUT DATA
// ============================================================================

export interface PompaData {
  nama: string;
  q_rated: number;            // m3/jam
  h_rated: number;            // m
  efisiensi_pompa: number;    // 0-1
  npsh_req: number;           // m
}

export interface PipaSegmen {
  id: string;                 // temp id (client-side)
  nama: string;               // "Suction Line 1"
  diameter: number;           // m (internal)
  panjang: number;            // m
  material: string;           // 'PVC', 'Steel', 'Concrete', 'GI', 'HDPE'
  roughness: number;          // ε (m)
}

export interface FittingItem {
  id: string;                 // temp id
  jenis: string;              // 'Elbow 90 LR'
  jumlah: number;
  K: number;                  // loss coefficient
}

export interface FluidaData {
  density: number;            // kg/m3 (air 20C = 998)
  viscosity: number;          // Pa.s (air 20C = 0.001002)
  temperature: number;        // C (info only)
}

export interface StaticHeadData {
  delta_z: number;            // m (elevasi suction - discharge)
  p1_atm: number;             // tekanan suction (atm)
  p2_atm: number;             // tekanan discharge (atm)
}

export interface HeadLossInput {
  pompa: PompaData;
  pipa: PipaSegmen[];
  fitting: FittingItem[];
  fluida: FluidaData;
  static_head: StaticHeadData;
  debit: number;              // Q (m3/jam) - operating point yang dihitung
}

// ============================================================================
// RESULT
// ============================================================================

export interface HeadLossResult {
  // Fluida & aliran
  kecepatan: number;          // v (m/s)
  reynolds: number;           // Re
  regime: 'laminar' | 'transisi' | 'turbulen';
  friction_factor: number;    // f

  // Head components
  velocity_head: number;      // v^2/2g (m)
  major_loss: number;         // hf (m) - total dari semua segmen
  minor_loss: number;         // hm (m) - total dari semua fitting
  static_head: number;        // (m)
  total_head: number;         // H_total (m)

  // NPSH
  npsh_available: number;     // m
  npsh_margin: number;        // NPSHa - NPSHr

  // Debug
  details: {
    label: string;
    value: number | string;
    unit?: string;
  }[];
}

// ============================================================================
// SYSTEM CURVE
// ============================================================================

export interface SystemCurvePoint {
  q: number;                  // m3/jam
  h: number;                  // m
}

export interface PumpCurvePoint {
  q: number;                  // m3/jam
  h: number;                  // m
}

export interface OperatingPoint {
  q: number;                  // m3/jam
  h: number;                  // m
  found: boolean;
}

// ============================================================================
// DEFAULTS
// ============================================================================

export const DEFAULT_POMPA: PompaData = {
  nama: 'Pompa 1',
  q_rated: 50,
  h_rated: 30,
  efisiensi_pompa: 0.75,
  npsh_req: 4,
};

export const DEFAULT_FLUIDA: FluidaData = {
  density: 998,               // air @20C
  viscosity: 0.001002,        // Pa.s
  temperature: 20,
};

export const DEFAULT_STATIC_HEAD: StaticHeadData = {
  delta_z: 5,
  p1_atm: 1,
  p2_atm: 1,
};

export const GRAVITASI = 9.80665;   // m/s2
export const ATM_TO_PA = 101325;    // Pa

// ============================================================================
// LIMITS
// ============================================================================

export const POMPA_LIMITS = {
  q_rated:          { min: 0.1,   max: 10000 },
  h_rated:          { min: 0.1,   max: 500 },
  efisiensi_pompa:  { min: 0.10,  max: 1.00 },
  npsh_req:         { min: 0,     max: 100 },
  diameter:         { min: 0.01,  max: 5 },
  panjang:          { min: 0.1,   max: 10000 },
  roughness:        { min: 0,     max: 0.1 },
  delta_z:          { min: -500,  max: 500 },
  p1_atm:           { min: 0,     max: 100 },
  p2_atm:           { min: 0,     max: 100 },
  debit:            { min: 0.01,  max: 10000 },
} as const;