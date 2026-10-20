'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { DASHBOARD_SCOPE_COOKIE, type DashboardScope } from '@/lib/dashboard/scope';

export async function getDashboardScope(): Promise<DashboardScope> {
  const cookieStore = await cookies();
  const v = cookieStore.get(DASHBOARD_SCOPE_COOKIE)?.value;
  return v === 'current' ? 'current' : 'all';
}

export async function setDashboardScope(scope: DashboardScope): Promise<{ ok: boolean }> {
  const cookieStore = await cookies();
  cookieStore.set(DASHBOARD_SCOPE_COOKIE, scope, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    httpOnly: false,
  });
  revalidatePath('/dashboard');
  return { ok: true };
}