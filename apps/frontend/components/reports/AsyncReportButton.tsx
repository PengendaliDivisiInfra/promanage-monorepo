'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';
import { Download, Loader2 } from 'lucide-react';

export function AsyncReportButton({ projectId, reportType }: { projectId: string, reportType: string }) {
  const [isGenerating, setIsGenerating] = useState(false);
  const supabase = createClient();

  const handleGenerate = async () => {
    setIsGenerating(true);
    const toastId = toast.loading("Memulai generate laporan...");
    
    try {
      // 1. Trigger Producer (Cloudflare Worker)
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'https://promanage-api-gateway.engineringf.workers.dev';
      const res = await fetch(`${apiUrl}/api/reports/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, reportType })
      });
      
      if (!res.ok) throw new Error("Gagal memicu antrean laporan");
      const { jobId } = await res.json();
      
      toast.loading("Laporan sedang diproses di latar belakang...", { id: toastId });

      // 2. Polling Supabase setiap 3 detik
      const interval = setInterval(async () => {
        // FIX: Casting supabase sebagai any untuk menembus strict type tabel baru
        const { data, error } = await (supabase as any)
          .from('generated_reports')
          .select('status, file_url')
          .eq('job_id', jobId)
          .single();

        if (data?.status === 'completed') {
          clearInterval(interval);
          toast.success("Laporan berhasil dibuat!", { 
            id: toastId,
            action: { label: 'Download', onClick: () => window.open(data.file_url, '_blank') }
          });
          setIsGenerating(false);
        }
      }, 3000);

      // Timeout pengaman (60 detik)
      setTimeout(() => {
        clearInterval(interval);
        if (isGenerating) {
          toast.error("Timeout menunggu laporan", { id: toastId });
          setIsGenerating(false);
        }
      }, 60000);

    } catch (err: any) {
      toast.error(err.message, { id: toastId });
      setIsGenerating(false);
    }
  };

  return (
    <button 
      onClick={handleGenerate} 
      disabled={isGenerating} 
      className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 bg-primary text-primary-foreground hover:bg-primary/90 h-10 px-4 py-2"
    >
      {isGenerating ? (
        <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Processing...</>
      ) : (
        <><Download className="mr-2 h-4 w-4" /> Generate Report</>
      )}
    </button>
  );
}
