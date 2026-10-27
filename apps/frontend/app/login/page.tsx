export const revalidate = 60;
export const dynamic = 'force-dynamic';

import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import Image from 'next/image';
import { createClient } from '@/lib/supabase/server';
import { CheckCircle2, Calculator, FileText } from 'lucide-react';
import { LoginButton } from './LoginButton';
import { FeatureShowcase } from '@/components/login/FeatureShowcase';
import { PremiumBackground } from '@/components/auth/premium-background';
// PM_LOGIN_ADAPTIVE_TEXT
import { ThemeToggle } from '@/components/theme-toggle';

export default async function LoginPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('org_id')
      .eq('id', user.id)
      .single();

    if (profile?.org_id) redirect('/dashboard');
    // Redirect handled by NextAuth
  }

  return (
    <PremiumBackground>
{/* Theme toggle — kanan atas */}
      <div className="absolute right-4 top-4 z-20 md:right-6 md:top-6">
        <ThemeToggle variant="icon" />
      </div>

      {/* Content */}
      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4 py-12">

        {/* === BRANDING BLOCK === */}
        <div className="flex flex-col items-center text-center mb-10 animate-in fade-in slide-in-from-top-4 duration-700">

          {/* Logo in white container */}
          <div className="mb-6 h-24 w-24 rounded-2xl ring-slate-300/40 dark:ring-white/20 transition-all duration-300 hover:ring-emerald-400/40 dark:hover:ring-emerald-400/40 flex items-center justify-center">
            <Image
              src="/logo-divisi-infrastruktur-45103c.png"
              alt="Divisi Infrastruktur"
              width={80}
              height={80}
              className="object-contain logo-3d-hero"
              priority
            />
          </div>

          {/* Brand text */}
          <div className="flex flex-col items-center gap-1.5 mb-8">
            <div className="flex items-center gap-3">
              <div className="h-px w-8 bg-emerald-700/40 dark:bg-emerald-200/60" />
              <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-200 uppercase tracking-[0.3em]">
                Divisi
              </div>
              <div className="h-px w-8 bg-emerald-700/40 dark:bg-emerald-200/60" />
            </div>
            <div className="text-2xl font-extrabold text-slate-900 dark:text-white dark:text-white tracking-[0.15em] leading-none">
              INFRASTRUKTUR
            </div>
          </div>

          {/* Hero headline */}
          <h1 className="max-w-2xl text-4xl md:text-5xl font-extrabold text-slate-900 dark:text-white dark:text-white tracking-tight leading-[1.15] mb-4">
            Kelola Proyek Konstruksi SDA
            <br />
            <span className="bg-gradient-to-r from-emerald-600 to-teal-600 dark:from-emerald-200 dark:to-teal-100 bg-clip-text text-transparent">
              Standar PUPR
            </span>
          </h1>

          <p className="max-w-xl text-base text-slate-600 dark:text-slate-400 dark:text-emerald-50/80 leading-relaxed">
            Platform terintegrasi sesuai SE DJBK No. 47/SE/Dk/2026
          </p>
        </div>

        {/* === FLOATING LOGIN CARD === */}
        <div className="w-full max-w-md animate-in fade-in slide-in-from-bottom-4 duration-700 delay-150">

          <div className="relative rounded-2xl bg-white/95 backdrop-blur-xl shadow-2xl ring-1 ring-white/40 p-8">

            {/* Card header */}
            <div className="text-center mb-7">
              <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                Selamat Datang Kembali
              </h2>
              <p className="text-sm text-slate-500 mt-1.5 leading-relaxed">
                Sign in untuk melanjutkan ke dashboard
              </p>
            </div>

            {/* Login button */}
            <Suspense fallback={<div className="h-12 rounded-lg bg-slate-100 animate-pulse" />}>
              <LoginButton />
            </Suspense>

            {/* Trust footer */}
            <div className="mt-6 pt-5 border-t border-slate-100 text-center">
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Dengan sign in, Anda menyetujui{' '}
                <span className="text-slate-600 dark:text-slate-400 underline decoration-dotted underline-offset-2">Syarat Layanan</span>
                {' '}dan{' '}
                <span className="text-slate-600 dark:text-slate-400 underline decoration-dotted underline-offset-2">Kebijakan Privasi</span>
              </p>
            </div>
          </div>

          {/* Card glow */}
          <div className="absolute inset-0 -z-10 rounded-2xl bg-emerald-400/20 blur-2xl scale-95" />
        </div>

        {/* === FEATURE SHOWCASE (interactive) === */}
        <div className="mt-12 w-full max-w-4xl animate-in fade-in duration-700 delay-300">
          <FeatureShowcase />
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

