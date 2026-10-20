export const revalidate = 60;
export const dynamic = 'force-dynamic';

import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import Image from 'next/image';
import { OnboardingForm } from '@/components/onboarding/OnboardingForm';
import { Check, Building2 } from 'lucide-react';
import { PremiumBackground } from '@/components/auth/premium-background';
// PM_ONBOARDING_ADAPTIVE_TEXT
import { ThemeToggle } from '@/components/theme-toggle';

export default async function OnboardingPage() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) redirect('/login');

    const { data: profile } = await supabase
      .from('profiles')
      .select('org_id')
      .eq('id', user.id)
      .single();

    if (profile?.org_id) {
      redirect('/dashboard');
    }
  } catch (error) {
    console.error('Error checking onboarding status:', error);
  }

  return (
    <PremiumBackground>
{/* Theme toggle â€” kanan atas */}
      <div className="absolute right-4 top-4 z-20 md:right-6 md:top-6">
        <ThemeToggle variant="icon" />
      </div>

      {/* Content */}
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4 py-12">

        {/* === BRANDING BLOCK === */}
        <div className="flex flex-col items-center text-center mb-8 animate-in fade-in slide-in-from-top-4 duration-700">

          {/* Logo */}
          <div className="mb-5 h-20 w-20 rounded-2xl ring-slate-300/40 dark:ring-white/20 flex items-center justify-center">
            <Image
              src="/logo-divisi-infrastruktur-45103c.png"
              alt="Divisi Infrastruktur"
              width={64}
              height={64}
              className="object-contain logo-3d-hero"
              priority
            />
          </div>

          {/* Brand */}
          <div className="flex flex-col items-center gap-1.5 mb-6">
            <div className="flex items-center gap-3">
              <div className="h-px w-8 bg-emerald-700/40 dark:bg-emerald-200/60" />
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-200 uppercase tracking-[0.3em]">
                Divisi
              </div>
              <div className="h-px w-8 bg-emerald-700/40 dark:bg-emerald-200/60" />
            </div>
            <div className="text-xl font-extrabold text-slate-900 dark:text-white tracking-[0.15em] leading-none">
              INFRASTRUKTUR
            </div>
          </div>

          {/* Hero */}
          <h1 className="max-w-2xl text-3xl md:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-[1.2] mb-3">
            Mulai dengan Workspace Anda
          </h1>

          <p className="max-w-xl text-sm md:text-base text-slate-600 dark:text-emerald-50/80 leading-relaxed">
            Satu langkah lagi untuk mengelola proyek SDA standar PUPR
          </p>
        </div>

        {/* === FLOATING CARD === */}
        <div className="relative w-full max-w-md animate-in fade-in slide-in-from-bottom-4 duration-700 delay-150">
          <div className="relative rounded-2xl bg-white/95 backdrop-blur-xl shadow-2xl ring-1 ring-white/40 p-7">

            {/* Card header */}
            <div className="mb-6">
              <div className="inline-flex items-center gap-2 text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1 mb-3">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Setup Workspace Baru
              </div>
              <h2 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
                <Building2 className="h-5 w-5 text-emerald-600" />
                Buat Organisasi Anda
              </h2>
              <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                Workspace adalah ruang kerja privat. Semua proyek dan data tim akan terisolasi di dalamnya.
              </p>
            </div>

            {/* Form */}
            <OnboardingForm />

            {/* Trust footer */}
            <div className="mt-5 pt-4 border-t border-slate-100 text-center">
              <p className="text-[10px] text-slate-400 leading-relaxed">
                Dengan melanjutkan, Anda menyetujui{' '}
                <span className="text-slate-600 underline decoration-dotted underline-offset-2">Syarat Layanan</span>
                {' '}dan{' '}
                <span className="text-slate-600 underline decoration-dotted underline-offset-2">Kebijakan Privasi</span>
              </p>
            </div>
          </div>

          {/* Card glow */}
          <div className="absolute inset-0 -z-10 rounded-2xl bg-emerald-400/20 blur-2xl scale-95" />
        </div>

        {/* === STEP INDICATOR === */}
        <div className="mt-8 w-full max-w-md animate-in fade-in duration-700 delay-300">
          <div className="flex items-center justify-center gap-2">
            {/* Step 1 â€” Completed */}
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-full bg-emerald-400/30 border border-emerald-300/50 flex items-center justify-center">
                <Check className="h-3.5 w-3.5 text-white" />
              </div>
              <span className="text-xs font-medium text-slate-500 dark:text-emerald-100/70">Akun</span>
            </div>

            {/* Connector */}
            <div className="h-px w-8 bg-emerald-700/40 dark:bg-emerald-300/40" />

            {/* Step 2 â€” Active */}
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-full flex items-center justify-center text-xs font-bold text-emerald-700">
                2
              </div>
              <span className="text-xs font-semibold text-slate-900 dark:text-white">Organisasi</span>
            </div>

            {/* Connector */}
            <div className="h-px w-8 bg-slate-300/50 dark:bg-white/20" />

            {/* Step 3 â€” Pending */}
            <div className="flex items-center gap-2">
              <div className="h-7 w-7 rounded-full bg-slate-200/50 dark:bg-white/10 border border-slate-300/40 dark:border-white/20 flex items-center justify-center text-xs font-medium text-slate-500 dark:text-emerald-100/60">
                3
              </div>
              <span className="text-xs font-medium text-slate-400 dark:text-emerald-100/50">Proyek</span>
            </div>
          </div>
        </div>

        {/* === COPYRIGHT === */}
        <div className="mt-10 text-center animate-in fade-in duration-700 delay-500">
          <div className="text-xs text-slate-500 dark:text-emerald-100/60 flex items-center gap-2 justify-center">
            <span>Â© 2026 Divisi Infrastruktur</span>
            <span className="h-1 w-1 rounded-full bg-emerald-700/50 dark:bg-emerald-300/50" />
            <span>ProManage Platform</span>
          </div>
        </div>
      </div>
    </PremiumBackground>
  );
}
