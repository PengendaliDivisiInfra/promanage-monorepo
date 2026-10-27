import { auth } from '@/auth';
import { redirect } from 'next/navigation';
import Image from 'next/image';
import { OnboardingForm } from '@/components/onboarding/OnboardingForm';
import { Check, Building2 } from 'lucide-react';
import { PremiumBackground } from '@/components/auth/premium-background';
import { ThemeToggle } from '@/components/theme-toggle';

export const dynamic = 'force-dynamic';

export default async function OnboardingPage() {
  // Gunakan NextAuth untuk cek session
  const session = await auth();

  // Jika belum login via NextAuth, lempar ke login
  if (!session?.user) {
    redirect('/login');
  }

  // Jika sudah punya org_id di token NextAuth, langsung ke dashboard
  if ((session.user as any)?.org_id) {
    redirect('/dashboard');
  }

  return (
    <PremiumBackground>
      <div className="absolute right-4 top-4 z-20 md:right-6 md:top-6">
        <ThemeToggle variant="icon" />
      </div>

      <div className="relative z-10 min-h-screen flex flex-col items-center justify-center px-4 py-12">
        <div className="flex flex-col items-center text-center mb-8 animate-in fade-in slide-in-from-top-4 duration-700">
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
          <h1 className="max-w-2xl text-3xl md:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-[1.2] mb-3">
            Mulai dengan Workspace Anda
          </h1>
          <p className="max-w-xl text-sm md:text-base text-slate-600 dark:text-emerald-50/80 leading-relaxed">
            Satu langkah lagi untuk mengelola proyek SDA standar PUPR
          </p>
        </div>

        <div className="relative w-full max-w-md animate-in fade-in slide-in-from-bottom-4 duration-700 delay-150">
          <div className="relative rounded-2xl bg-white/95 backdrop-blur-xl shadow-2xl ring-1 ring-white/40 p-7">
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
            <OnboardingForm />
          </div>
          <div className="absolute inset-0 -z-10 rounded-2xl bg-emerald-400/20 blur-2xl scale-95" />
        </div>
      </div>
    </PremiumBackground>
  );
}
