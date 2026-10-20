"use client"

import { useRef, useState } from "react"
import { useRouter } from "next/navigation"
import Image from "next/image"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Upload, Trash2, Loader2, AlertTriangle, ImageIcon } from "lucide-react"
import { uploadCompanyLogo, deleteCompanyLogo } from "@/lib/storage/company-logo"

interface Props {
  projectId: string
  currentLogoUrl: string | null
}

export function CompanyLogoUpload({ projectId, currentLogoUrl }: Props) {
  const router = useRouter()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (file: File) => {
    setError(null)
    setUploading(true)
    try {
      const formData = new FormData()
      formData.append("logo", file)

      const result = await uploadCompanyLogo(projectId, formData)
      if (!result.ok) {
        setError(result.error || "Upload gagal")
        toast.error("Upload logo gagal", { description: result.error })
        return
      }

      toast.success("Logo berhasil di-upload")
      router.refresh()
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Upload gagal"
      setError(msg)
      toast.error("Upload gagal", { description: msg })
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  const handleDelete = async () => {
    if (!confirm("Yakin hapus logo perusahaan?")) return
    setDeleting(true)
    try {
      const result = await deleteCompanyLogo(projectId)
      if (!result.ok) {
        toast.error("Hapus logo gagal", { description: result.error })
        return
      }
      toast.success("Logo dihapus")
      router.refresh()
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ImageIcon className="h-5 w-5" />
          Logo Perusahaan
        </CardTitle>
        <CardDescription>
          Logo akan tampil di header RAB, print, dan export PDF.
          Format: PNG, JPEG, SVG, atau WEBP. Max 2 MB.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {currentLogoUrl ? (
          <div className="flex items-center gap-4 rounded-md border bg-muted/30 p-4">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-md border bg-white p-1">
              <img
                src={currentLogoUrl}
                alt="Company logo"
                className="max-h-full max-w-full object-contain"
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">Logo aktif</p>
              <p className="truncate text-xs text-muted-foreground">
                {currentLogoUrl.split("/").pop()}
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || deleting}
            >
              {uploading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-2 h-4 w-4" />
              )}
              Ganti
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDelete}
              disabled={uploading || deleting}
              className="text-destructive hover:text-destructive"
            >
              {deleting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}
            </Button>
          </div>
        ) : (
          <div
            className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed p-8 transition-colors hover:bg-muted/30"
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? (
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            ) : (
              <Upload className="h-8 w-8 text-muted-foreground" />
            )}
            <p className="text-sm font-medium">
              {uploading ? "Uploading..." : "Klik untuk upload logo"}
            </p>
            <p className="text-xs text-muted-foreground">
              PNG, JPEG, SVG, atau WEBP (max 2 MB)
            </p>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/svg+xml,image/webp"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void handleFile(f)
          }}
        />

        {error ? (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
    </Card>
  )
}