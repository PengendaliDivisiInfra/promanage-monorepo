"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Download, Printer, Loader2, FileText } from "lucide-react"
import type { RabData } from "@/lib/rab/types"
import { downloadRabPdf, printRabPdf } from "@/lib/rab/pdf-template"

interface Props {
  data: RabData
}

export function RabPreviewClient({ data }: Props) {
  const [generating, setGenerating] = useState<"download" | "print" | null>(null)

  const handleDownload = async () => {
    setGenerating("download")
    try {
      await downloadRabPdf(data, `RAB-${data.project.code}-${Date.now()}.pdf`)
      toast.success("PDF berhasil di-download")
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Gagal generate PDF"
      toast.error("Download gagal", { description: msg })
    } finally {
      setGenerating(null)
    }
  }

  const handlePrint = async () => {
    setGenerating("print")
    try {
      await printRabPdf(data)
      toast.info("Preview PDF dibuka di tab baru", {
        description: "Gunakan Ctrl+P untuk print",
      })
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Gagal preview PDF"
      toast.error("Preview gagal", { description: msg })
    } finally {
      setGenerating(null)
    }
  }

  return (
    <Card>
      <CardContent className="p-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <FileText className="h-5 w-5 text-muted-foreground" />
          <div>
            <p className="text-sm font-medium">RAB Ready</p>
            <p className="text-xs text-muted-foreground">
              {data.items.length} item · {data.resources.upah.length + data.resources.bahan.length + data.resources.alat.length} resource
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={handlePrint}
            disabled={generating !== null}
          >
            {generating === "print" ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Printer className="mr-2 h-4 w-4" />
            )}
            Print Preview
          </Button>
          <Button
            onClick={handleDownload}
            disabled={generating !== null}
          >
            {generating === "download" ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Download className="mr-2 h-4 w-4" />
            )}
            Download PDF
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================
// Session 27 — Actions-only component (untuk PageHeader.actions)
// ============================================================
export function RabPreviewActions({ data }: Props) {
  const [generating, setGenerating] = useState<'download' | 'print' | null>(null);

  const handleDownload = async () => {
    setGenerating('download');
    try {
      await downloadRabPdf(data, 'RAB-' + data.project.code + '-' + Date.now() + '.pdf');
      toast.success('PDF berhasil di-download');
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal generate PDF';
      toast.error('Download gagal', { description: msg });
    } finally {
      setGenerating(null);
    }
  };

  const handlePrint = async () => {
    setGenerating('print');
    try {
      await printRabPdf(data);
      toast.info('Preview PDF dibuka di tab baru', {
        description: 'Gunakan Ctrl+P untuk print',
      });
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Gagal preview PDF';
      toast.error('Preview gagal', { description: msg });
    } finally {
      setGenerating(null);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={handlePrint}
        disabled={generating !== null}
      >
        {generating === 'print' ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Printer className="mr-2 h-4 w-4" />
        )}
        Print Preview
      </Button>
      <Button
        size="sm"
        onClick={handleDownload}
        disabled={generating !== null}
      >
        {generating === 'download' ? (
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        ) : (
          <Download className="mr-2 h-4 w-4" />
        )}
        Download PDF
      </Button>
    </div>
  );
}