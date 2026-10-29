import { auth } from '@/auth';
import { createAdminClient } from '@/lib/supabase/admin';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const timestamp = new Date().toISOString();
  const version = process.env.NEXT_PUBLIC_APP_VERSION ?? 'unknown';

  try {
    const supabase = createAdminClient();
    const { error } = await supabase.from('organizations').select('id').limit(1);

    if (error) {
      return NextResponse.json(
        {
          status: 'degraded',
          timestamp,
          version,
          checks: { database: 'fail' },
          error: error.message,
        },
        { status: 503, headers: { 'Cache-Control': 'no-store' } }
      );
    }

    return NextResponse.json(
      {
        status: 'ok',
        timestamp,
        version,
        checks: { database: 'ok' },
        region: 'ap-southeast-1',
      },
      { status: 200, headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      {
        status: 'down',
        timestamp,
        version,
        error: err instanceof Error ? err.message : 'Unknown error',
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}