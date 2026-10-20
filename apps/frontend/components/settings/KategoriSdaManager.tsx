"use client"

import { useMemo, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Plus, Pencil, Trash2, Loader2, AlertTriangle } from "lucide-react"
import {
  createKategoriSda,
  updateKategoriSda,
  deleteKategoriSda,
  type KategoriSda,
} from "@/app/actions/kategori-sda"

type Draft = {
  id?: string
  code: string
  name: string
  description: string
  sort_order: number
  is_active: boolean
}

const EMPTY: Draft = {
  code: "",
  name: "",
  description: "",
  sort_order: 0,
  is_active: true,
}

export function KategoriSdaManager({ initial }: { initial: KategoriSda[] }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [error, setError] = useState<string | null>(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const sorted = useMemo(
    () =>
      [...initial].sort(
        (a, b) =>
          a.sort_order - b.sort_order || a.code.localeCompare(b.code),
      ),
    [initial],
  )

  const openCreate = () => {
    const nextSort =
      sorted.length > 0
        ? Math.max(...sorted.map((k) => k.sort_order)) + 1
        : 1
    setDraft({ ...EMPTY, sort_order: nextSort })
    setError(null)
    setOpen(true)
  }

  const openEdit = (k: KategoriSda) => {
    setDraft({
      id: k.id,
      code: k.code,
      name: k.name,
      description: k.description ?? "",
      sort_order: k.sort_order,
      is_active: k.is_active,
    })
    setError(null)
    setOpen(true)
  }

  const submit = () => {
    setError(null)
    startTransition(async () => {
      const res = draft.id
        ? await updateKategoriSda(draft.id, {
            code: draft.code,
            name: draft.name,
            description: draft.description,
            sort_order: draft.sort_order,
            is_active: draft.is_active,
          })
        : await createKategoriSda({
            code: draft.code,
            name: draft.name,
            description: draft.description,
            sort_order: draft.sort_order,
            is_active: draft.is_active,
          })

      if (!res.ok) {
        setError(res.error)
        return
      }
      toast.success(draft.id ? "Kategori diperbarui" : "Kategori ditambahkan")
      setOpen(false)
      router.refresh()
    })
  }

  const askDelete = (id: string) => setConfirmDeleteId(id)

  const confirmDelete = () => {
    if (!confirmDeleteId) return
    const id = confirmDeleteId
    setConfirmDeleteId(null)
    startTransition(async () => {
      const res = await deleteKategoriSda(id)
      if (!res.ok) {
        toast.error("Tidak bisa dihapus", { description: res.error })
        return
      }
      toast.success("Kategori dihapus")
      router.refresh()
    })
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle>Kategori SDA</CardTitle>
          <CardDescription>
            Klasifikasi AHSP sesuai SE DJBK No. 47/SE/Dk/2026 (SDA-01 s.d. SDA-10).
          </CardDescription>
        </div>
        <Button size="sm" onClick={openCreate}>
          <Plus className="mr-2 h-4 w-4" />
          Tambah Kategori
        </Button>
      </CardHeader>
      <CardContent>
        {sorted.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            Belum ada kategori. Klik <strong>Tambah Kategori</strong> untuk mulai.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[80px]">Urut</TableHead>
                <TableHead className="w-[110px]">Kode</TableHead>
                <TableHead>Nama</TableHead>
                <TableHead className="hidden md:table-cell">Deskripsi</TableHead>
                <TableHead className="w-[110px]">Status</TableHead>
                <TableHead className="w-[120px] text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {sorted.map((k) => (
                <TableRow key={k.id}>
                  <TableCell className="text-muted-foreground">
                    {k.sort_order}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline">{k.code}</Badge>
                  </TableCell>
                  <TableCell className="font-medium">{k.name}</TableCell>
                  <TableCell className="hidden max-w-[340px] truncate text-muted-foreground md:table-cell">
                    {k.description || "-"}
                  </TableCell>
                  <TableCell>
                    {k.is_active ? (
                      <Badge variant="secondary">Aktif</Badge>
                    ) : (
                      <Badge variant="outline">Nonaktif</Badge>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => openEdit(k)}
                      disabled={pending}
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => askDelete(k.id)}
                      disabled={pending}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      {/* Dialog Create/Edit */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {draft.id ? "Edit Kategori SDA" : "Tambah Kategori SDA"}
            </DialogTitle>
            <DialogDescription>
              Kode unik per organisasi, contoh <code>SDA-01</code>.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3">
            {error ? (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-1">
                <label className="text-xs font-medium">Urut</label>
                <Input
                  type="number"
                  min={0}
                  value={draft.sort_order}
                  onChange={(e) =>
                    setDraft({ ...draft, sort_order: Number(e.target.value) || 0 })
                  }
                />
              </div>
              <div className="col-span-2">
                <label className="text-xs font-medium">Kode</label>
                <Input
                  placeholder="SDA-XX"
                  value={draft.code}
                  onChange={(e) => setDraft({ ...draft, code: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium">Nama</label>
              <Input
                placeholder="Komponen Dasar Konstruksi"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </div>

            <div>
              <label className="text-xs font-medium">Deskripsi (opsional)</label>
              <Input
                placeholder="Tanah, Pasangan, Beton, dll."
                value={draft.description}
                onChange={(e) =>
                  setDraft({ ...draft, description: e.target.value })
                }
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={draft.is_active}
                onChange={(e) =>
                  setDraft({ ...draft, is_active: e.target.checked })
                }
              />
              Aktif (muncul di dropdown Calculator)
            </label>
          </div>

          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Batal
            </Button>
            <Button onClick={submit} disabled={pending}>
              {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Confirm Delete */}
      <Dialog
        open={confirmDeleteId !== null}
        onOpenChange={(o) => !o && setConfirmDeleteId(null)}
      >
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Hapus kategori ini?</DialogTitle>
            <DialogDescription>
              Kategori yang masih dipakai AHSP tidak akan bisa dihapus.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="ghost"
              onClick={() => setConfirmDeleteId(null)}
              disabled={pending}
            >
              Batal
            </Button>
            <Button
              variant="destructive"
              onClick={confirmDelete}
              disabled={pending}
            >
              {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Hapus
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}