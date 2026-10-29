import * as Sentry from "@sentry/cloudflare";
import { getCorsHeaders } from "./cors";
import { createClient } from "@supabase/supabase-js";
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
import * as XLSX from "xlsx"; // Import library Excel

interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string; // Tambahkan ini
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

      // Zero Trust Rate Limiter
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

        // ENDPOINT ASINKRON (PRODUCER)
        if (url.pathname === "/api/reports/generate" && request.method === "POST") {
          const body = await request.json() as any;
          if (!body.projectId || !body.reportType) {
            return new Response(JSON.stringify({ error: "Missing projectId or reportType" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
          }

          const jobId = crypto.randomUUID();
          await env.JOBS_QUEUE.send({ jobId, projectId: body.projectId, reportType: body.reportType, timestamp: new Date().toISOString() });

          return new Response(JSON.stringify({ status: "queued", message: "Report generation started", jobId }), {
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
    // HANDLER 2: QUEUE (BACKGROUND CONSUMER) - SPRINT 5 UPGRADE
    // ============================================================
    async queue(batch: MessageBatch<any>, env: Env, ctx: ExecutionContext): Promise<void> {
      // Gunakan Service Role Key untuk bypass RLS (agar bisa upload ke Storage & insert DB)
      const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

      for (const message of batch.messages) {
        try {
          console.log(`[QUEUE] Memproses Job ID: ${message.body.jobId} - ${message.body.reportType}`);
          
          const { projectId, reportType, jobId } = message.body;

          // 1. Ambil Data Asli dari Supabase
          const { data: tasks, error: fetchErr } = await supabase
            .from('tasks')
            .select('task_code, name, cost, actual_cost, progress_pct, start_date, finish_date')
            .eq('project_id', projectId);

          if (fetchErr) throw new Error(`Gagal ambil data: ${fetchErr.message}`);

          // 2. Format Data ke Excel (XLSX)
          const worksheet = XLSX.utils.json_to_sheet(tasks || []);
          const workbook = XLSX.utils.book_new();
          XLSX.utils.book_append_sheet(workbook, worksheet, "Tasks Report");
          
          // Konversi ke Buffer
          const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });

          // 3. Upload ke Supabase Storage (Bucket: 'reports')
          const fileName = `${projectId}/${jobId}.xlsx`;
          const { error: uploadErr } = await supabase.storage
            .from('reports')
            .upload(fileName, excelBuffer, { 
              contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
              upsert: true 
            });

          if (uploadErr) throw new Error(`Gagal upload ke Storage: ${uploadErr.message}`);

          // 4. Dapatkan Public URL
          const { data: urlData } = supabase.storage.from('reports').getPublicUrl(fileName);

          // 5. Simpan Log ke Database
          const { error: dbErr } = await supabase.from('generated_reports').insert({
            job_id: jobId,
            project_id: projectId,
            report_type: reportType,
            status: 'completed',
            file_url: urlData.publicUrl,
            created_at: new Date().toISOString()
          });

          if (dbErr) throw new Error(`Gagal simpan ke DB: ${dbErr.message}`);

          console.log(`[QUEUE] Job ID: ${jobId} Selesai. File: ${urlData.publicUrl}`);
          message.ack();
        } catch (error: any) {
          console.error(`[QUEUE] Gagal memproses Job ID: ${message.body.jobId}`, error.message);
          Sentry.captureException(error, { tags: { queue: 'reports', jobId: message.body.jobId } });
          message.retry();
        }
      }
    }
  }
);