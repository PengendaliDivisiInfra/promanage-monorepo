import { createClient } from '@supabase/supabase-js';

/**
 * Session 40AA â€” Supabase admin client
 *
 * Priority chain (anti-crash during migration):
 *   1. SUPABASE_SECRET_KEY       (new format, sb_secret_* â€” recommended)
 *   2. SUPABASE_SERVICE_ROLE_KEY (legacy JWT â€” fallback, deprecated late 2026)
 *
 * Rollback = hapus SUPABASE_SECRET_KEY dari env, fallback otomatis aktif.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const newKey = process.env.SUPABASE_SECRET_KEY;
  const legacyKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const key = newKey || legacyKey;
  const usedSource = newKey ? 'SUPABASE_SECRET_KEY' : legacyKey ? 'SUPABASE_SERVICE_ROLE_KEY' : 'none';

  if (!url || !key) {
    throw new Error(
      `Supabase Admin Client Error: Missing URL or API key. URL: ${!!url}, ` +
      `SECRET_KEY: ${!!newKey}, SERVICE_ROLE_KEY: ${!!legacyKey}, used: ${usedSource}`
    );
  }

  // Debug log (hapus setelah 24 jam clean di production)
  if (process.env.NODE_ENV !== 'production' || process.env.DEBUG_SUPABASE_KEY === '1') {
    console.log(`[admin-client] Using ${usedSource}`);
  }

  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' })
    }
  });
}