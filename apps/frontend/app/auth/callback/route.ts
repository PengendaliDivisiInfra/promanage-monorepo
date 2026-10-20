import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';

/**
 * OAuth Callback Handler — FIXED (Session 38)
 *
 * SECURITY: New user TIDAK auto-assign ke org manapun.
 * - Profile dibuat dengan org_id = NULL
 * - Redirect ke /onboarding supaya user bikin org sendiri
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/dashboard';

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=no_code_provided`);
  }

  const supabase = await createClient();
  const { error: exchangeErr, data: exchangeData } =
    await supabase.auth.exchangeCodeForSession(code);

  if (exchangeErr || !exchangeData.user) {
    console.error('[Auth Callback] Exchange error:', exchangeErr?.message);
    return NextResponse.redirect(
      `${origin}/login?error=${encodeURIComponent(exchangeErr?.message || 'auth_failed')}`
    );
  }

  const user = exchangeData.user;

  try {
    const admin = createAdminClient() as any;

    const { data: existingProfile } = await admin
      .from('profiles')
      .select('id, org_id, role')
      .eq('id', user.id)
      .maybeSingle();

    if (!existingProfile) {
      // First login -> create profile WITHOUT org_id
      // User wajib onboarding untuk bikin org sendiri
      const { error: insertErr } = await admin.from('profiles').insert({
        id: user.id,
        email: user.email ?? '',
        full_name:
          user.user_metadata?.full_name ??
          user.user_metadata?.name ??
          null,
        avatar_url: user.user_metadata?.avatar_url ?? null,
        org_id: null,
        role: 'member',
      });

      if (insertErr) {
        console.error('[Auth Callback] Profile insert error:', insertErr.message);
      }

      return NextResponse.redirect(`${origin}/onboarding`);
    }

    // Existing profile — cek punya org?
    if (!existingProfile.org_id) {
      return NextResponse.redirect(`${origin}/onboarding`);
    }

    // Punya org → lanjut ke dashboard
    return NextResponse.redirect(`${origin}${next}`);
  } catch (err: any) {
    console.error('[Auth Callback] Unexpected error:', err?.message);
    return NextResponse.redirect(`${origin}${next}`);
  }
}