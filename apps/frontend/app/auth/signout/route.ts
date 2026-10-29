import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const supabase = createAdminClient();
  await supabase.auth.signOut();

  // Redirect ke login
  return NextResponse.redirect(new URL('/login', request.url), {
    status: 303,
  });
}