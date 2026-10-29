import * as Sentry from "@sentry/cloudflare";
import { getCorsHeaders } from "./cors";
import { createClient } from "@supabase/supabase-js";
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib"; // IMPORT PDF-LIB

interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  SENTRY_DSN: string;
  CF_VERSION_METADATA: { id: string };
  PROMANAGE_CACHE: KVNamespace;
  UPSTASH_REDIS_REST_URL: string;
  UPSTASH_REDIS_REST_TOKEN: string;
  JOBS_QUEUE: Queue;
}

export default Sentry.withSentry(
  (env: Env) => ({
    dsn: env.SENTRY_DSN,
    release: env.CF_VERSION_METADATA?.id,
    tracesSampleRate: 0.1,
  }),
  {
    // ============================================================
    // HANDLER 1: FETCH (HTTP API GATEWAY)
    // ============================================================
    async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
      const origin = request.headers.get("Origin");
      const corsHeaders = getCorsHeaders(origin);

      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: corsHeaders });
      }

      try {
        const redis = new Redis({ url: env.UPSTASH_REDIS_REST_URL, token: env.UPSTASH_REDIS_REST_TOKEN });
        const rateLimiter = new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(20, "10 s") });
        const ip = request.headers.get("CF-Connecting-IP") || "127.0.0.1";
        const { success, limit, remaining } = await rateLimiter.limit(ip);

        if (!success) {
          return new Response(JSON.stringify({ error: "Too Many Requests" }), {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json", "X-RateLimit-Limit": limit.toString(), "X-RateLimit-Remaining": remaining.toString() },
          });
        }
      } catch (err) {
        Sentry.captureException(err);
      }

      try {
        const url = new URL(request.url);
        const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);

        if (url.pathname === "/api/reports/generate" && request.method === "POST") {
          const body = await request.json() as any;
          if (!body.projectId || !body.reportType) {
            return new Response(JSON.stringify({ error: "Missing projectId or reportType" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
          }

          const jobId = crypto.randomUUID();
          await env.JOBS_QUEUE.send({ jobId, projectId: body.projectId, reportType: body.reportType, timestamp: new Date().toISOString() });

          return new Response(JSON.stringify({ status: "queued", message: "PDF generation started", jobId }), {
            status: 202, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        if (url.pathname === "/api/health") {
          const { error: dbError } = await supabase.from('projects').select('id').limit(1);
          return new Response(JSON.stringify({ status: dbError ? 'degraded' : 'ok', version: env.CF_VERSION_METADATA?.id }), {
            status: dbError ? 503 : 200, headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        return new Response(JSON.stringify({ error: "Endpoint not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });

      } catch (error) {
        Sentry.captureException(error, { tags: { path: new URL(request.url).pathname, method: request.method } });
        return new Response(JSON.stringify({ error: "Internal Server Error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    },

    // ============================================================
    // HANDLER 2: QUEUE (BACKGROUND CONSUMER - GENERATE PDF)
    // ============================================================
    async queue(batch: MessageBatch<any>, env: Env, ctx: ExecutionContext): Promise<void> {
      const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

      for (const message of batch.messages) {
        try {
          console.log(`[QUEUE] Memproses PDF Job ID: ${message.body.jobId} - ${message.body.reportType}`);
          
          const { projectId, reportType, jobId } = message.body;

          // 1. Ambil Data Proyek
          const { data: project, error: projErr } = await supabase
            .from('projects')
            .select('name, code, contract_value, location')
            .eq('id', projectId)
            .single();

          if (projErr) throw new Error(`Gagal ambil data proyek: ${projErr.message}`);

          // 2. Ambil Data Tasks untuk Ringkasan RAB
          const { data: tasks, error: taskErr } = await supabase
            .from('tasks')
            .select('task_code, name, cost, actual_cost, progress_pct')
            .eq('project_id', projectId)
            .order('wbs', { ascending: true });

          if (taskErr) throw new Error(`Gagal ambil data tasks: ${taskErr.message}`);

          // 3. Buat Dokumen PDF menggunakan pdf-lib
          const pdfDoc = await PDFDocument.create();
          const page = pdfDoc.addPage([595.28, 841.89]); // Ukuran A4 (dalam points)
          const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
          const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

          let y = 800; // Posisi Y awal
          const drawText = (text: string, x: number, size: number, isBold = false) => {
            page.drawText(text, { x, y, size, font: isBold ? fontBold : font, color: rgb(0, 0, 0) });
          };

          // Header
          drawText("DIVISI INFRASTRUKTUR - PRO MANAGE", 50, 16, true);
          drawText(`LAPORAN PROYEK: ${project?.name || 'Unknown'}`, 50, 12, true);
          drawText(`Kode Proyek: ${project?.code || '-'}`, 50, 10);
          drawText(`Lokasi: ${project?.location || '-'}`, 50, 10);
          y -= 30;

          // Garis pemisah
          page.drawLine({ start: { x: 50, y }, end: { x: 545, y }, thickness: 1, color: rgb(0.8, 0.8, 0.8) });
          y -= 20;

          // Tabel Header
          drawText("NO", 50, 9, true);
          drawText("KODE TASK", 80, 9, true);
          drawText("NAMA PEKERJAAN", 160, 9, true);
          drawText("COST (Rp)", 420, 9, true);
          drawText("PROGRES", 500, 9, true);
          y -= 15;

          // Loop Data Tasks
          let totalCost = 0;
          tasks?.forEach((t, idx) => {
            if (y < 50) return; // Cegah overflow (bisa ditambah addPage jika perlu)
            totalCost += Number(t.cost) || 0;
            drawText(String(idx + 1), 50, 8);
            drawText(t.task_code || '-', 80, 8);
            drawText((t.name || '-').substring(0, 40), 160, 8); // Potong teks panjang
            drawText(Number(t.cost || 0).toLocaleString('id-ID'), 420, 8);
            drawText(`${Number(t.progress_pct || 0).toFixed(0)}%`, 500, 8);
            y -= 12;
          });

          // Footer / Summary
          y -= 10;
          page.drawLine({ start: { x: 50, y }, end: { x: 545, y }, thickness: 1, color: rgb(0.8, 0.8, 0.8) });
          y -= 20;
          drawText("TOTAL RENCANA ANGGARAN (RAB):", 50, 11, true);
          drawText(`Rp ${totalCost.toLocaleString('id-ID')}`, 420, 11, true);
          
          drawText(`Dicetak pada: ${new Date().toLocaleString('id-ID')}`, 50, 8);

          // 4. Simpan PDF ke Uint8Array
          const pdfBytes = await pdfDoc.save();

          // 5. Upload ke Supabase Storage
          const fileName = `${projectId}/${jobId}.pdf`;
          const { error: uploadErr } = await supabase.storage
            .from('reports')
            .upload(fileName, pdfBytes, { 
              contentType: 'application/pdf',
              upsert: true 
            });

          if (uploadErr) throw new Error(`Gagal upload ke Storage: ${uploadErr.message}`);

          // 6. Dapatkan Public URL
          const { data: urlData } = supabase.storage.from('reports').getPublicUrl(fileName);

          // 7. Simpan Log ke Database
          const { error: dbErr } = await supabase.from('generated_reports').insert({
            job_id: jobId,
            project_id: projectId,
            report_type: reportType,
            status: 'completed',
            file_url: urlData.publicUrl,
            created_at: new Date().toISOString()
          });

          if (dbErr) throw new Error(`Gagal simpan ke DB: ${dbErr.message}`);

          console.log(`[QUEUE] PDF Job ID: ${jobId} Selesai. File: ${urlData.publicUrl}`);
          message.ack();
        } catch (error: any) {
          console.error(`[QUEUE] Gagal memproses PDF Job ID: ${message.body.jobId}`, error.message);
          Sentry.captureException(error, { tags: { queue: 'reports', jobId: message.body.jobId } });
          message.retry();
        }
      }
    }
  }
);