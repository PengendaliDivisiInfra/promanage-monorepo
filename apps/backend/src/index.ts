import * as Sentry from "@sentry/cloudflare";
import { getCorsHeaders } from "./cors";
import { createClient } from "@supabase/supabase-js";

interface Env {
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  SENTRY_DSN: string;
  CF_VERSION_METADATA: { id: string };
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

      try {
        // Inisialisasi Supabase Client (Edge Compatible)
        const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY);

        const url = new URL(request.url);
        
        // Contoh Endpoint API Gateway
        if (url.pathname === "/api/health") {
          const { data, error } = await supabase.from('projects').select('count', { count: 'exact', head: true });
          
          if (error) throw error;

          return new Response(JSON.stringify({ 
            status: "ok", 
            message: "API Gateway is running!", 
            project_count: data 
          }), {
            status: 200,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }

        // Fallback 404
        return new Response(JSON.stringify({ error: "Endpoint not found" }), { 
          status: 404, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        });

      } catch (error) {
        // Sentry akan menangkap error ini secara otomatis
        Sentry.captureException(error);
        return new Response(JSON.stringify({ error: "Internal Server Error" }), { 
          status: 500, 
          headers: { ...corsHeaders, "Content-Type": "application/json" } 
        });
      }
    },
  }
);