import * as Sentry from "@sentry/cloudflare";
import { getCorsHeaders } from "./cors";
import { createClient } from "@supabase/supabase-js";
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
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
            status: 429, headers: { ...corsHeaders, "Content-Type": "application/json", "X-RateLimit-Limit": limit.toString(), "X-RateLimit-Remaining": remaining.toString() },
          });
        }
      } catch (err) {
        Sentry.captureException(err);
      }

      try {
        const url = new URL(request.url);
        const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);

        // PRODUCER ENDPOINT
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

    // CONSUMER WORKER (Proses Nyata)
    async queue(batch: MessageBatch<any>, env: Env, ctx: ExecutionContext): Promise<void> {
      const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);

      for (const message of batch.messages) {
        try {
          console.log(`[QUEUE] Memproses Job ID: ${message.body.jobId} - ${message.body.reportType}`);
          
          // 1. Ambil data asli dari Supabase berdasarkan projectId
          const { data: tasks, error: fetchErr } = await supabase
            .from('tasks')
            .select('name, cost, progress_pct')
            .eq('project_id', message.body.projectId);

          if (fetchErr) throw fetchErr;

          // 2. Generate CSV Content (Simulasi Laporan Excel/PDF)
          const csvHeader = "Task Name,Cost (IDR),Progress (%)\n";
          const csvRows = (tasks || []).map(t => `"${t.name}",${t.cost},${t.progress_pct}`).join('\n');
          const fileContent = csvHeader + csvRows;

          // 3. Upload ke Supabase Storage (Bucket: reports)
          const fileName = `${message.body.projectId}/${message.body.jobId}.csv`;
          const { error: uploadErr } = await supabase.storage
            .from('reports')
            .upload(fileName, fileContent, { contentType: 'text/csv', upsert: true });

          if (uploadErr) throw uploadErr;

          // 4. Dapatkan Public URL
          const { data: urlData } = supabase.storage.from('reports').getPublicUrl(fileName);

          // 5. Simpan log ke database
          const { error: dbErr } = await supabase.from('generated_reports').insert({
            job_id: message.body.jobId,
            project_id: message.body.projectId,
            report_type: message.body.reportType,
            status: 'completed',
            file_url: urlData.publicUrl,
            created_at: new Date().toISOString()
          });

          if (dbErr) throw dbErr;

          console.log(`[QUEUE] Job ID: ${message.body.jobId} Selesai.`);
          message.ack();
        } catch (error) {
          console.error(`[QUEUE] Gagal memproses Job ID: ${message.body.jobId}`, error);
          Sentry.captureException(error, { tags: { queue: 'reports', jobId: message.body.jobId } });
          message.retry();
        }
      }
    }
  }
);
