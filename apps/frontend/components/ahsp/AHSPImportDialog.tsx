"use client"

import { useCallback, useMemo, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  Upload, FileSpreadsheet, Loader2, AlertTriangle, CheckCircle2, Sparkles,
} from "lucide-react"
import {
  importAHSPFromRows,
  type ImportAHSPRow,
} from "@/app/actions/ahsp-import"
import { DownloadTemplateButton } from '@/components/shared/DownloadTemplateButton'
import { parseAHSPPupr } from '@/lib/import/parse-ahsp-pupr';

const REQUIRED_COLUMNS = [
  "ahsp_code", "description", "unit", "component_type", "hsd_code", "coefficient",
] as const

// NEW: tambah INFORMATIONAL untuk baris tanpa komponen
const VALID_COMPONENT_TYPES = ["Bahan", "Upah", "Alat", "INFORMATIONAL"] as const

type GroupedAHSP = {
  ahsp_code: string
  description: string
  unit: string
  sda_category?: string
  overhead_pct: number
  smkk_pct: number
  components: ImportAHSPRow[]
  // NEW — Fase 8.c.2
  estimated: boolean
  estimated_from?: string
  hasComponents: boolean
}

interface Props {
  mode?: 'master' | 'working';
  projectId?: string;
}

export function AHSPImportDialog({ mode = 'master', projectId }: Props) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [open, setOpen] = useState(false)
  const [fileName, setFileName] = useState<string | null>(null)
  const [rows, setRows] = useState<ImportAHSPRow[]>([])
  const [error, setError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)

  const grouped = useMemo<GroupedAHSP[]>(() => {
    const map = new Map<string, GroupedAHSP>()
    for (const r of rows) {
      const code = String(r.ahsp_code ?? "").trim()
      if (!code) continue
      if (!map.has(code)) {
        map.set(code, {
          ahsp_code: code,
          description: String(r.description ?? "").trim(),
          unit: String(r.unit ?? "").trim(),
          sda_category: r.sda_category,
          overhead_pct: Number(r.overhead_pct ?? 10),
          smkk_pct: Number(r.smkk_pct ?? 0),
          components: [],
          estimated: Boolean(r.estimated),
          estimated_from: r.estimated_from,
          hasComponents: false,
        })
      }
      const g = map.get(code)!
      // Hanya push ke components kalau bukan INFORMATIONAL dan ada hsd_code
      if (r.hsd_code && r.component_type && r.component_type !== "INFORMATIONAL") {
        g.components.push(r)
        g.hasComponents = true
      }
    }
    return Array.from(map.values())
  }, [rows])

  const totalComponents = grouped.reduce((s, g) => s + g.components.length, 0)
  const estimatedCount = grouped.filter((g) => g.estimated).length
  const verifiedCount = grouped.length - estimatedCount
  const noComponentsCount = grouped.filter((g) => !g.hasComponents).length

  const reset = useCallback(() => {
    setFileName(null); setRows([]); setError(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }, [])

  const handleOpenChange = (next: boolean) => {
    setOpen(next)
    if (!next) reset()
  }

  const handlePUPRParse = async (buffer: ArrayBuffer): Promise<boolean> => {
    const puprResult = parseAHSPPupr(buffer);
    if (puprResult.format !== 'pupr') return false;

    if (puprResult.errors.length > 0) {
      throw new Error(puprResult.errors[0]);
    }
    if (puprResult.ahsp_list.length === 0) {
      return false;
    }

    const converted: ImportAHSPRow[] = [];
    for (const b of puprResult.ahsp_list) {
      for (const c of b.components) {
        converted.push({
          ahsp_code: b.ahsp_code,
          description: b.description,
          unit: b.unit,
          sda_category: undefined,
          overhead_pct: b.biaya_umum_pct + b.keuntungan_pct || 10,
          smkk_pct: 0,
          component_type: c.component_type,
          hsd_code: c.name,
          coefficient: c.coefficient,
          harsat: Number(c.unit_price) || 0,
          estimated: false,
          estimated_from: undefined,
        } as any);
      }
    }
    setRows(converted);
    toast.success(
      `Format PUPR terdeteksi: ${puprResult.ahsp_list.length} AHSP, ${converted.length} komponen`
    );
    return true;
  };

  const handleFile = async (file: File) => {
    setError(null); setRows([]); setFileName(file.name)

    try {
      const buf = await file.arrayBuffer()

      // Coba PUPR format dulu
      const isPUPR = await handlePUPRParse(buf)
      if (isPUPR) return

      // 👇 TAMBAHKAN IMPORT DINAMIS DI SINI 👇
      const XLSX = await import("xlsx");

      // Fallback: long format (CSV/XLSX dengan kolom ahsp_code, dll)
      const wb = XLSX.read(buf, { type: "array" })
      const sheetName = wb.SheetNames[0]
      if (!sheetName) throw new Error("File CSV kosong atau tidak valid.")

      const sheet = wb.Sheets[sheetName]
      const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
        defval: "", raw: false,
      })
      if (raw.length === 0) throw new Error("Tidak ada baris data di file.")

      const normalized = raw.map((r) => {
        const out: Record<string, unknown> = {}
        for (const [k, v] of Object.entries(r)) {
          out[k.trim().replace(/^\uFEFF/, "")] = v
        }
        return out
      })

      const missing = REQUIRED_COLUMNS.filter((c) => !(c in normalized[0]))
      if (missing.length > 0) {
        throw new Error("Kolom wajib tidak ditemukan: " + missing.join(", "))
      }

      const parsed: ImportAHSPRow[] = []
      const invalidRows: string[] = []

      normalized.forEach((r, idx) => {
        const ahsp_code = String(r.ahsp_code ?? "").trim()
        const hsd_code = String(r.hsd_code ?? "").trim()
        const component_type = String(r.component_type ?? "").trim()

        if (!ahsp_code) {
          invalidRows.push("baris " + (idx + 2) + ": ahsp_code kosong")
          return
        }

        // NEW: terima baris INFORMATIONAL / tanpa komponen
        const isInformational =
          !hsd_code || !component_type || component_type === "INFORMATIONAL"

        if (!isInformational) {
          if (!VALID_COMPONENT_TYPES.includes(
            component_type as (typeof VALID_COMPONENT_TYPES)[number]
          )) {
            invalidRows.push(
              "baris " + (idx + 2) + ": component_type harus Bahan/Upah/Alat/INFORMATIONAL (dapat: " + component_type + ")"
            )
            return
          }
        }

        // Parse estimated flag — dari CSV string "True"/"False"
        const estimatedRaw = String(r.estimated ?? "").trim().toLowerCase()
        const estimated = estimatedRaw === "true" || estimatedRaw === "1"
        const estimated_from = r.estimated_from
          ? String(r.estimated_from).trim()
          : undefined

        parsed.push({
          ahsp_code,
          description: String(r.description ?? "").trim(),
          unit: String(r.unit ?? "").trim(),
          sda_category: r.sda_category ? String(r.sda_category).trim() : undefined,
          overhead_pct: r.overhead_pct ? Number(r.overhead_pct) : undefined,
          smkk_pct: r.smkk_pct ? Number(r.smkk_pct) : undefined,
          component_type: isInformational
            ? "INFORMATIONAL"
            : (component_type as ImportAHSPRow["component_type"]),
          hsd_code: isInformational ? "" : hsd_code,
          coefficient: isInformational ? 0 : Number(r.coefficient ?? 0),
          harsat: isInformational ? 0 : Number(r.harsat ?? 0) || 0,
          estimated,
          estimated_from,
        })
      })

      if (invalidRows.length > 0) {
        throw new Error(
          invalidRows.slice(0, 5).join("; ") +
            (invalidRows.length > 5 ? " (+" + (invalidRows.length - 5) + " lainnya)" : "")
        )
      }
      if (parsed.length === 0) {
        throw new Error("Tidak ada baris komponen valid di file.")
      }

      setRows(parsed)
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Gagal membaca file CSV."
      setError(msg)
      toast.error("Gagal membaca CSV", { description: msg })
    }
  }

  const handleImport = async () => {
    if (rows.length === 0) return
    setImporting(true)
    try {
      const result = await importAHSPFromRows(rows, { mode, projectId })

      if (!result.ok) {
        const first = result.errors[0]?.message ?? "Import gagal."
        toast.error("Import selesai dengan error", {
          description:
            first +
            (result.errors.length > 1
              ? " (+" + (result.errors.length - 1) + " error lain)" : ""),
        })
        return
      }

      const desc =
        result.ahsp_created + " AHSP baru · " +
        result.components_added + " komponen · " +
        result.verified_count + " verified · " +
        result.estimated_count + " estimated"

      toast.success("Import AHSP berhasil", { description: desc })
      setOpen(false)
      reset()
      router.refresh()
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Import gagal."
      toast.error("Import gagal", { description: msg })
    } finally {
      setImporting(false)
    }
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Upload className="mr-2 h-4 w-4" />
        Import AHSP
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent className="sm:max-w-2xl flex max-h-[90vh] flex-col gap-4">
          <DialogHeader className="shrink-0">
            <DialogTitle>Import AHSP dari CSV {mode === 'working' ? '(Working Copy)' : '(Master)'}</DialogTitle>
            <DialogDescription>
              Unggah file CSV dengan header: ahsp_code, description, unit,
              sda_category, overhead_pct, smkk_pct, component_type, hsd_code,
              coefficient, estimated, estimated_from. component_type wajib
              Bahan/Upah/Alat (atau INFORMATIONAL untuk AHSP tanpa komponen).
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 min-h-0 space-y-4 overflow-y-auto pr-1">
            <div>
              <Input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) void handleFile(f)
                }}
              />
              {fileName ? (
                <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  {fileName}
                </p>
              ) : null}
            </div>

            {error ? (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            {grouped.length > 0 ? (
              <div className="rounded-md border">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/40 px-3 py-2">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                    Pratinjau
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="secondary">{grouped.length} AHSP</Badge>
                    <Badge variant="secondary">{totalComponents} Komponen</Badge>
                    {verifiedCount > 0 && (
                      <Badge variant="outline" className="border-green-600/40 text-green-700">
                        {verifiedCount} Verified
                      </Badge>
                    )}
                    {estimatedCount > 0 && (
                      <Badge variant="outline" className="border-amber-500/40 text-amber-700">
                        <Sparkles className="mr-1 h-3 w-3" />
                        {estimatedCount} Estimated
                      </Badge>
                    )}
                    {noComponentsCount > 0 && (
                      <Badge variant="outline" className="text-muted-foreground">
                        {noComponentsCount} Tanpa Komponen
                      </Badge>
                    )}
                  </div>
                </div>
                <ScrollArea className="max-h-64">
                  <ul className="divide-y text-sm">
                    {grouped.map((g) => (
                      <li key={g.ahsp_code} className="px-3 py-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              {g.description || g.ahsp_code}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {g.ahsp_code} · {g.unit || "-"} · OH {g.overhead_pct}% · SMKK {g.smkk_pct}%
                              {g.estimated && g.estimated_from
                                ? " · dari " + g.estimated_from
                                : ""}
                            </p>
                          </div>
                          <div className="flex shrink-0 gap-1">
                            {g.estimated ? (
                              <Badge variant="outline" className="border-amber-500/40 text-amber-700">
                                <Sparkles className="mr-1 h-3 w-3" />
                                Est.
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="border-green-600/40 text-green-700">
                                Verified
                              </Badge>
                            )}
                            <Badge variant="outline">
                              {g.components.length} komponen
                            </Badge>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </ScrollArea>
              </div>
            ) : null}
          </div>

          <DialogFooter className="shrink-0">
            <Button
              type="button"
              variant="ghost"
              onClick={() => setOpen(false)}
              disabled={importing}
            >
              Batal
            </Button>
            <DownloadTemplateButton type="ahsp" className="mr-auto" />
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const input = document.querySelector<HTMLInputElement>('input[type=file]')
                input?.click()
              }}
              disabled={importing}
            >
              Pilih File
            </Button>
            <Button
              type="button"
              onClick={handleImport}
              disabled={rows.length === 0 || importing}
            >
              {importing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Import
              {grouped.length > 0 ? " (" + grouped.length + " AHSP)" : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}