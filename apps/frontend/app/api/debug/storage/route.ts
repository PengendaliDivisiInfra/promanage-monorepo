import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export async function GET() {
  // Session 40N: Disabled in production (public debug endpoint using service_role)
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.json({ ok: false, error: 'Debug endpoint disabled' }, { status: 404 });
  }
  try {
    const admin = createAdminClient();

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

    console.log('[Debug] URL exists:', !!url);
    console.log('[Debug] KEY exists:', !!key);
    console.log('[Debug] URL:', url?.substring(0, 30));
    console.log('[Debug] KEY length:', key?.length);

    const { data: buckets, error: errBuckets } = await admin.storage.listBuckets();

    if (errBuckets) {
      return NextResponse.json({
        ok: false,
        error: errBuckets.message,
        errorDetail: errBuckets,
        env: { url: !!url, key: !!key },
      });
    }

    const { data: bucket, error: errGet } = await admin.storage.getBucket('company-logo');

    return NextResponse.json({
      ok: true,
      env: { url: !!url, key: !!key, keyLength: key?.length },
      bucketsCount: buckets?.length ?? 0,
      buckets: buckets?.map((b) => ({ id: b.id, name: b.name, public: b.public })),
      targetBucket: bucket,
      targetError: errGet?.message,
    });
  } catch (e: any) {
    return NextResponse.json({ ok: false, error: e.message }, { status: 500 });
  }
}