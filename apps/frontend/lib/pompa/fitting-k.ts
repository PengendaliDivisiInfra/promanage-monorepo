// ============================================================================
// POMPA - Konstanta Fitting & Material (Fase 8.h)
// Referensi: Crane TP-410 + PUPR standard
// ============================================================================

// ============================================================================
// FITTING K VALUES (loss coefficient)
// ============================================================================

export interface FittingPreset {
  jenis: string;
  K: number;
  kategori: 'Elbow' | 'Valve' | 'Tee' | 'Entrance' | 'Exit' | 'Lainnya';
}

export const FITTING_PRESETS: FittingPreset[] = [
  // Elbow
  { jenis: 'Elbow 90 (long radius)',  K: 0.90, kategori: 'Elbow' },
  { jenis: 'Elbow 90 (short radius)', K: 1.50, kategori: 'Elbow' },
  { jenis: 'Elbow 45 (long radius)',  K: 0.40, kategori: 'Elbow' },
  { jenis: 'Elbow 90 (miter)',        K: 1.30, kategori: 'Elbow' },
  { jenis: 'Bend R/D=2',              K: 0.30, kategori: 'Elbow' },
  { jenis: 'Bend R/D=4',              K: 0.20, kategori: 'Elbow' },

  // Valve
  { jenis: 'Gate valve (open)',       K: 0.20, kategori: 'Valve' },
  { jenis: 'Gate valve (half)',       K: 2.10, kategori: 'Valve' },
  { jenis: 'Globe valve (open)',      K: 10.00, kategori: 'Valve' },
  { jenis: 'Ball valve (open)',       K: 0.05, kategori: 'Valve' },
  { jenis: 'Butterfly valve (open)',  K: 0.60, kategori: 'Valve' },
  { jenis: 'Check valve (swing)',     K: 2.50, kategori: 'Valve' },
  { jenis: 'Check valve (lift)',      K: 12.00, kategori: 'Valve' },

  // Tee
  { jenis: 'Tee (through flow)',      K: 0.40, kategori: 'Tee' },
  { jenis: 'Tee (branch flow)',       K: 1.00, kategori: 'Tee' },

  // Entrance / Exit
  { jenis: 'Entrance (sharp)',        K: 0.50, kategori: 'Entrance' },
  { jenis: 'Entrance (rounded)',      K: 0.05, kategori: 'Entrance' },
  { jenis: 'Exit (discharge)',        K: 1.00, kategori: 'Exit' },

  // Lainnya
  { jenis: 'Reducer (gradual)',       K: 0.15, kategori: 'Lainnya' },
  { jenis: 'Expansion (gradual)',     K: 0.30, kategori: 'Lainnya' },
  { jenis: 'Strainer',                K: 2.00, kategori: 'Lainnya' },
  { jenis: 'Flow meter',              K: 1.50, kategori: 'Lainnya' },
];

// ============================================================================
// MATERIAL ROUGHNESS (ε dalam meter)
// ============================================================================

export interface MaterialPreset {
  nama: string;
  roughness: number;   // m
}

export const MATERIAL_PRESETS: MaterialPreset[] = [
  { nama: 'PVC',              roughness: 0.0000015 },   // 0.0015 mm
  { nama: 'HDPE',             roughness: 0.000007 },    // 0.007 mm
  { nama: 'Steel Commercial', roughness: 0.000045 },    // 0.045 mm
  { nama: 'Steel Galvanized', roughness: 0.00015 },     // 0.15 mm
  { nama: 'Cast Iron',        roughness: 0.00026 },     // 0.26 mm
  { nama: 'Concrete (new)',   roughness: 0.0003 },      // 0.3 mm
  { nama: 'Concrete (old)',   roughness: 0.003 },       // 3 mm
  { nama: 'Copper',           roughness: 0.0000015 },
  { nama: 'Aluminium',        roughness: 0.0000015 },
];

export function getRoughness(material: string): number {
  const found = MATERIAL_PRESETS.find(
    (m) => m.nama.toLowerCase() === material.toLowerCase()
  );
  return found ? found.roughness : 0.000045;   // default steel
}

export function getFittingK(jenis: string): number {
  const found = FITTING_PRESETS.find((f) => f.jenis === jenis);
  return found ? found.K : 0;
}