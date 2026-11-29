import * as Sentry from "@sentry/cloudflare";
import { getCorsHeaders } from "./cors";
import { createClient } from "@supabase/supabase-js";
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SUPABASE_SERVICE_ROLE_KEY: string;
  INTERNAL_API_SECRET?: string;
  SENTRY_DSN: string;
  CF_VERSION_METADATA: { id: string };
  PROMANAGE_CACHE: KVNamespace;
  UPSTASH_REDIS_REST_URL: string;
  UPSTASH_REDIS_REST_TOKEN: string;
  JOBS_QUEUE: Queue;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_REPORT_TYPES = new Set(["rab", "ipmr", "evm", "summary"]);

async function authorizeProjectRequest(
  request: Request,
  env: Env,
  projectId: string,
): Promise<{ ok: true; userId: string } | { ok: false; status: number; error: string }> {
  const admin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);
  let userId: string | null = null;

  // Jalur 1: Internal Server-to-Server (Next.js Server Action -> Worker)
  const internalSecret = request.headers.get("X-Internal-Secret");
  const forwardedUserId = request.headers.get("X-User-Id");
  if (env.INTERNAL_API_SECRET && internalSecret === env.INTERNAL_API_SECRET && forwardedUserId) {
    userId = forwardedUserId;
  }

  // Jalur 2: Supabase Bearer JWT dari klien
  if (!userId) {
    const authHeader = request.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return { ok: false, status: 401, error: "Unauthorized: Missing Bearer token" };
    }
    const token = authHeader.slice(7).trim();
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data?.user?.id) {
      return { ok: false, status: 401, error: "Unauthorized: Invalid or expired token" };
    }
    userId = data.user.id;
  }

  // Cek Super Admin
  const { data: profile } = await admin
    .from("profiles")
    .select("is_super_admin")
    .eq("id", userId)
    .maybeSingle();

  if (profile?.is_super_admin) {
    return { ok: true, userId };
  }

  // Cek keanggotaan proyek
  const { data: member } = await admin
    .from("project_members")
    .select("role")
    .eq("project_id", projectId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!member) {
    return { ok: false, status: 403, error: "Forbidden: Anda tidak memiliki akses ke proyek ini" };
  }

  return { ok: true, userId };
}

export default Sentry.withSentry(
  (env: Env) => ({
    dsn: env.SENTRY_DSN,
    release: env.CF_VERSION_METADATA?.id,
    tracesSampleRate: 0.1,
  }),
  {
    async fetch(request: Request, env: Env): Promise<Response> {
      const origin = request.headers.get("Origin");
      const corsHeaders = getCorsHeaders(origin);

      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: corsHeaders });
      }

      // Rate Limiting per IP
      try {
        const redis = new Redis({
          url: env.UPSTASH_REDIS_REST_URL,
          token: env.UPSTASH_REDIS_REST_TOKEN,
        });
        const rateLimiter = new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(20, "10 s"),
        });
        const ip = request.headers.get("CF-Connecting-IP") || "127.0.0.1";
        const { success, limit, remaining } = await rateLimiter.limit(ip);

        if (!success) {
          return new Response(JSON.stringify({ error: "Too Many Requests" }), {
            status: 429,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
              "X-RateLimit-Limit": limit.toString(),
              "X-RateLimit-Remaining": remaining.toString(),
            },
          });
        }
      } catch (err) {
        Sentry.captureException(err);
      }

      try {
        const url = new URL(request.url);

        if (url.pathname === "/api/reports/generate" && request.method === "POST") {
          const body = (await request.json()) as { projectId?: string; reportType?: string };
          if (!body.projectId || !UUID_RE.test(body.projectId)) {
            return new Response(JSON.stringify({ error: "Invalid or missing projectId" }), {
              status: 400,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          }
          if (!body.reportType || !ALLOWED_REPORT_TYPES.has(body.reportType)) {
            return new Response(JSON.stringify({ error: "Invalid reportType" }), {
              status: 400,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          }

          const authz = await authorizeProjectRequest(request, env, body.projectId);
          if (!authz.ok) {
            return new Response(JSON.stringify({ error: authz.error }), {
              status: authz.status,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            });
          }

          const jobId = crypto.randomUUID();
          await env.JOBS_QUEUE.send({
            jobId,
            projectId: body.projectId,
            reportType: body.reportType,
            requestedBy: authz.userId,
            timestamp: new Date().toISOString(),
          });

          return new Response(
            JSON.stringify({ status: "queued", message: "PDF generation started", jobId }),
            {
              status: 202,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            },
          );
        }

        if (url.pathname === "/api/health" && request.method === "GET") {
          const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);
          const { error: dbError } = await supabase.from("projects").select("id").limit(1);
          return new Response(
            JSON.stringify({
              status: dbError ? "degraded" : "ok",
              version: env.CF_VERSION_METADATA?.id,
            }),
            {
              status: dbError ? 503 : 200,
              headers: { ...corsHeaders, "Content-Type": "application/json" },
            },
          );
        }

        return new Response(JSON.stringify({ error: "Endpoint not found" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      } catch (error) {
        Sentry.captureException(error, {
          tags: { path: new URL(request.url).pathname, method: request.method },
        });
        return new Response(JSON.stringify({ error: "Internal Server Error" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    },

    async queue(batch: MessageBatch<any>, env: Env): Promise<void> {
      const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY);

      for (const message of batch.messages) {
        try {
          const { projectId, reportType, jobId } = message.body;

          const { data: project, error: projErr } = await supabase
            .from("projects")
            .select("name, code, contract_value, location")
            .eq("id", projectId)
            .single();
          if (projErr) throw new Error(`Gagal ambil data proyek: ${projErr.message}`);

          const { data: tasks, error: taskErr } = await supabase
            .from("tasks")
            .select("task_code, name, cost, actual_cost, progress_pct, is_summary")
            .eq("project_id", projectId)
            .eq("is_summary", false)
            .order("wbs", { ascending: true });
          if (taskErr) throw new Error(`Gagal ambil data tasks: ${taskErr.message}`);

          const pdfDoc = await PDFDocument.create();
          const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
          const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

          const PAGE_W = 595.28;
          const PAGE_H = 841.89;
          let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
          let y = 800;

          const drawText = (text: string, x: number, size: number, isBold = false) => {
            // Sanitasi karakter non-WinAnsi agar pdf-lib tidak melempar error encoding
            const safe = text.replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");
            page.drawText(safe, { x, y, size, font: isBold ? fontBold : font, color: rgb(0, 0, 0) });
          };

          const drawTableHeader = () => {
            drawText("NO", 50, 9, true);
            drawText("KODE TASK", 80, 9, true);
            drawText("NAMA PEKERJAAN", 160, 9, true);
            drawText("COST (Rp)", 420, 9, true);
            drawText("PROGRES", 500, 9, true);
            y -= 15;
          };

          drawText("DIVISI INFRASTRUKTUR - PRO MANAGE", 50, 16, true);
          y -= 18;
          drawText(`LAPORAN PROYEK: ${project?.name || "Unknown"}`, 50, 12, true);
          y -= 14;
          drawText(`Kode Proyek: ${project?.code || "-"} | Lokasi: ${project?.location || "-"}`, 50, 9);
          y -= 14;
          page.drawLine({ start: { x: 50, y }, end: { x: 545, y }, thickness: 1, color: rgb(0.8, 0.8, 0.8) });
          y -= 18;

          drawTableHeader();

          let totalCost = 0;
          (tasks || []).forEach((t: any, idx: number) => {
            if (y < 70) {
              page = pdfDoc.addPage([PAGE_W, PAGE_H]);
              y = 800;
              drawTableHeader();
            }
            const costNum = Number(t.cost) || 0;
            totalCost += costNum;
            drawText(String(idx + 1), 50, 8);
            drawText(t.task_code || "-", 80, 8);
            drawText((t.name || "-").substring(0, 42), 160, 8);
            drawText(costNum.toLocaleString("id-ID"), 420, 8);
            drawText(`${Number(t.progress_pct || 0).toFixed(0)}%`, 500, 8);
            y -= 12;
          });

          if (y < 75) {
            page = pdfDoc.addPage([PAGE_W, PAGE_H]);
            y = 800;
          }

          y -= 10;
          page.drawLine({ start: { x: 50, y }, end: { x: 545, y }, thickness: 1, color: rgb(0.8, 0.8, 0.8) });
          y -= 18;
          drawText("TOTAL RENCANA ANGGARAN (RAB):", 50, 11, true);
          drawText(`Rp ${totalCost.toLocaleString("id-ID")}`, 400, 11, true);
          y -= 16;
          drawText(`Dicetak pada: ${new Date().toLocaleString("id-ID")}`, 50, 8);

          const pdfBytes = await pdfDoc.save();
          const fileName = `${projectId}/${jobId}.pdf`;

          const { error: uploadErr } = await supabase.storage
            .from("reports")
            .upload(fileName, pdfBytes, { contentType: "application/pdf", upsert: true });
          if (uploadErr) throw new Error(`Gagal upload ke Storage: ${uploadErr.message}`);

          // Gunakan signed URL (berlaku 7 hari) agar dokumen tidak terbuka permanen ke publik
          const { data: signedData, error: signErr } = await supabase.storage
            .from("reports")
            .createSignedUrl(fileName, 60 * 60 * 24 * 7);
          const fileUrl =
            !signErr && signedData?.signedUrl
              ? signedData.signedUrl
              : supabase.storage.from("reports").getPublicUrl(fileName).data.publicUrl;

          const { error: dbErr } = await supabase.from("generated_reports").insert({
            job_id: jobId,
            project_id: projectId,
            report_type: reportType,
            status: "completed",
            file_url: fileUrl,
            created_at: new Date().toISOString(),
          });
          if (dbErr) throw new Error(`Gagal simpan ke DB: ${dbErr.message}`);

          message.ack();
        } catch (error: any) {
          console.error(`[QUEUE] Gagal memproses PDF Job ID: ${message.body?.jobId}`, error?.message);
          Sentry.captureException(error, { tags: { queue: "reports", jobId: message.body?.jobId } });
          message.retry();
        }
      }
    },
  },
);