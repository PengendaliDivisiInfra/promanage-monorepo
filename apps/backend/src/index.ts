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

      // Handle CORS Preflight
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: corsHeaders });
      }

      // ============================================================
      // ZERO TRUST: RATE LIMITING MIDDLEWARE
      // ============================================================
      try {
        const redis = new Redis({
          url: env.UPSTASH_REDIS_REST_URL,
          token: env.UPSTASH_REDIS_REST_TOKEN,
        });
        const rateLimiter = new Ratelimit({
          redis,
          limiter: Ratelimit.slidingWindow(20, "10 s"), // Maksimal 20 req / 10 detik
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
              "X-RateLimit-Remaining": remaining.toString()
            },
          });
        }
      } catch (err) {
        // Jika Upstash error, log ke Sentry tapi biarkan request lewat
        Sentry.captureException(err);
      }
      // ============================================================

      try {
        const url = new URL(request.url);
        const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);

        // ============================================================
        // ENDPOINT: GET /api/master/ahsp (DENGAN CACHING)
        // ============================================================
        if (url.pathname === "/api/master/ahsp" && request.method === "GET") {
          const cacheKey = "master_ahsp_all";
          
          let cachedData = await env.PROMANAGE_CACHE.get(cacheKey, { type: "json" });
          
          if (cachedData) {
            return new Response(JSON.stringify(cachedData), {
              status: 200,
              headers: { 
                ...corsHeaders, 
                "Content-Type": "application/json",
                "X-Cache-Status": "HIT"
              },
            });
          }

          const { data, error } = await supabase
            .from('master_ahsp')
            .select('*')
            .eq('is_master', true);

          if (error) throw error;

          ctx.waitUntil(
            env.PROMANAGE_CACHE.put(cacheKey, JSON.stringify(data), {
              expirationTtl: 3600, 
            })
          );

          return new Response(JSON.stringify(data), {
            status: 200,
            headers: { 
              ...corsHeaders, 
              "Content-Type": "application/json",
              "X-Cache-Status": "MISS"
            },
          });
        }

        // ============================================================
        // ENDPOINT: GET /api/master/hsd (DENGAN CACHING)
        // ============================================================
        if (url.pathname === "/api/master/hsd" && request.method === "GET") {
          const cacheKey = "master_hsd_all";
          
          let cachedData = await env.PROMANAGE_CACHE.get(cacheKey, { type: "json" });
          
          if (cachedData) {
            return new Response(JSON.stringify(cachedData), {
              status: 200,
              headers: { 
                ...corsHeaders, 
                "Content-Type": "application/json",
                "X-Cache-Status": "HIT"
              },
            });
          }

          const { data, error } = await supabase
            .from('master_hsd')
            .select('*'); 

          if (error) throw error;

          ctx.waitUntil(
            env.PROMANAGE_CACHE.put(cacheKey, JSON.stringify(data), {
              expirationTtl: 3600, 
            })
          );

          return new Response(JSON.stringify(data), {
            status: 200,
            headers: { 
              ...corsHeaders, 
              "Content-Type": "application/json",
              "X-Cache-Status": "MISS"
            },
          });
        }

        // ============================================================
        // ENDPOINT: GET /api/health (ENHANCED)
        // ============================================================
        if (url.pathname === "/api/health") {
          // Cek koneksi ke Supabase (Ping)
          const { error: dbError } = await supabase.from('projects').select('id').limit(1);
          
          const status = dbError ? 'degraded' : 'ok';
          const statusCode = dbError ? 503 : 200;

          return new Response(JSON.stringify({ 
            status, 
            version: env.CF_VERSION_METADATA?.id || 'unknown',
            timestamp: new Date().toISOString(),
            services: {
              database: dbError ? 'down' : 'up',
            }
          }), {
            status: statusCode,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        // Fallback 404
        return new Response(JSON.stringify({ error: "Endpoint not found" }), { 
          status: 404, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        });

      } catch (error) {
        // Tangkap error dengan Sentry Tags
        Sentry.captureException(error, {
          tags: {
            path: new URL(request.url).pathname,
            method: request.method,
          }
        });
        return new Response(JSON.stringify({ error: "Internal Server Error" }), { 
          status: 500, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        });
      }
    },
  }
);