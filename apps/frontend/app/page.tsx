export const revalidate = 60;
import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import {
  CheckCircle2, BarChart3, Calculator, Calendar, ShieldCheck,
  Users, BookOpen, ArrowRight, Sparkles, Layers, FileText, Zap,
  GitCommit, TrendingUp, Briefcase, UserCheck, Coins, Gauge,
} from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-white">

      {/* ============================== NAVBAR ============================== */}
      <nav className="border-b bg-white/95 backdrop-blur-xl sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-[72px] items-center">

            <Link href="/" className="flex items-center gap-3.5 group py-2">
              <div className="w-12 h-12 rounded-xl flex items-center justify-center.5 group-hover:shadow-lg group-hover:ring-emerald-300 transition-all">
                <Image
                  src="/logo-divisi-infrastruktur-45103c.png"
                  alt="Divisi Infrastruktur"
                  width={40}
                  height={40}
                  className="object-contain logo-3d"
                  priority
                />
              </div>
              <div className="hidden sm:block">
                <div className="text-[10px] font-bold text-emerald-700 uppercase tracking-[0.22em] leading-none mb-1">
                  Divisi
                </div>
                <div className="text-[17px] font-extrabold text-slate-900 leading-none tracking-tight">
                  Infrastruktur
                </div>
              </div>
            </Link>

            <div className="hidden md:flex items-center gap-1">
              <Link href="#features" className="text-sm font-medium text-slate-600 hover:text-emerald-700 px-3 py-2 rounded-md hover:bg-emerald-50 transition-colors">
                Fitur
              </Link>
              <Link href="#manual" className="text-sm font-medium text-slate-600 hover:text-emerald-700 px-3 py-2 rounded-md hover:bg-emerald-50 transition-colors">
                Manual Book
              </Link>
              <Link href="#about" className="text-sm font-medium text-slate-600 hover:text-emerald-700 px-3 py-2 rounded-md hover:bg-emerald-50 transition-colors">
                Tentang
              </Link>

              <div className="w-px h-5 bg-slate-200 mx-3" />

              <Link href="/login">
                <Button variant="ghost" size="sm" className="text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 font-medium">
                  Masuk
                </Button>
              </Link>

              {/* === CTA NAVBAR â€” PUTIH SOLID + TEKS EMERALD === */}
              <Link href="/login">
                <Button
                  size="sm"
                  className="bg-white text-emerald-700 border-2 border-emerald-600 hover:bg-emerald-600 hover:text-white shadow-sm hover:shadow-md transition-all font-semibold h-9 px-4"
                >
                  Mulai Sekarang
                  <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
                </Button>
              </Link>
            </div>

            <Link href="/login" className="md:hidden">
              <Button size="sm" className="bg-white text-emerald-700 border-2 border-emerald-600 hover:bg-emerald-600 hover:text-white font-semibold">
                Masuk
              </Button>
            </Link>
          </div>
        </div>
      </nav>

      {/* ============================== HERO ============================== */}
      <section className="relative overflow-hidden bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-900 text-white">
        <div className="absolute -top-40 -right-40 h-[500px] w-[500px] rounded-full bg-emerald-400/20 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 h-[500px] w-[500px] rounded-full bg-teal-400/15 blur-3xl" />
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 h-[400px] w-[400px] rounded-full bg-white/5 blur-3xl" />

        <div
          className="absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.5) 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 md:py-32">
          <div className="text-center max-w-3xl mx-auto">

            <div className="flex flex-col items-center mb-12">
              <div className="w-24 h-24 rounded-2xl ring-white/20 flex items-center justify-center mb-8">
                <Image
                  src="/logo-divisi-infrastruktur-45103c.png"
                  alt="Divisi Infrastruktur"
                  width={80}
                  height={80}
                  className="object-contain logo-3d-hero"
                  priority
                />
              </div>

              <div className="flex items-center gap-3 mb-3">
                <div className="h-px w-10 bg-emerald-200/60" />
                <div className="text-[11px] font-bold text-emerald-200 uppercase tracking-[0.32em]">
                  Divisi
                </div>
                <div className="h-px w-10 bg-emerald-200/60" />
              </div>
              <div className="text-2xl font-extrabold tracking-[0.18em] leading-none">
                INFRASTRUKTUR
              </div>
            </div>

            <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-md border border-white/25 text-white px-4 py-1.5 rounded-full text-xs font-semibold mb-8">
              <Sparkles className="h-3.5 w-3.5 text-emerald-200" />
              Platform Manajemen Proyek SDA Standar PUPR
            </div>

            <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight leading-[1.1] mb-7">
              Kelola Proyek Konstruksi SDA
              <br />
              <span className="bg-gradient-to-r from-emerald-200 to-teal-100 bg-clip-text text-transparent">
                Lebih Cerdas &amp; Terukur
              </span>
            </h1>

            <p className="text-base md:text-lg text-emerald-50/90 max-w-xl mx-auto mb-12 leading-relaxed">
              Platform terintegrasi untuk penjadwalan (CPM), Gantt Chart, Kurva S, EVM, dan
              perhitungan AHSP sesuai <strong className="text-white">SE DJBK No. 47/SE/Dk/2026</strong>.
            </p>

            <div className="flex flex-col sm:flex-row justify-center gap-3 mb-14">
              <Link href="/login">
                <Button size="lg" className="h-13 px-8 text-base bg-white text-emerald-700 hover:bg-emerald-50 shadow-lg hover:shadow-xl transition-all w-full sm:w-auto font-semibold rounded-lg">
                  Mulai Sekarang â€” Gratis
                  <ArrowRight className="h-4 w-4 ml-2" />
                </Button>
              </Link>

              <Link href="#manual">
                <Button size="lg" className="h-13 px-8 text-base bg-white/10 border-2 border-white/70 text-white hover:bg-white hover:text-emerald-700 backdrop-blur-sm w-full sm:w-auto font-semibold rounded-lg transition-all">
                  <BookOpen className="h-4 w-4 mr-2" />
                  Baca Manual Book
                </Button>
              </Link>
            </div>

            <div className="flex flex-wrap justify-center items-center gap-x-8 gap-y-4">
              {[
                '508 AHSP SE 47/2026',
                'Multi-User & Multi-Tenant',
                'Tanpa Biaya Bulanan',
              ].map((t) => (
                <div key={t} className="flex items-center gap-2.5">
                  <div className="h-6 w-6 rounded-full bg-emerald-400/25 border border-emerald-300/50 flex items-center justify-center">
                    <CheckCircle2 className="h-4 w-4 text-emerald-100" strokeWidth={2.5} />
                  </div>
                  <span className="text-sm font-semibold text-white">{t}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ============================== FEATURES ============================== */}
      <section id="features" className="py-20 md:py-28 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16 max-w-2xl mx-auto">
            <div className="inline-flex items-center gap-2 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1 mb-4">
              <Layers className="h-3.5 w-3.5" />
              Fitur Unggulan
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-4 tracking-tight">
              Semua yang Anda Butuhkan
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Satu platform terintegrasi untuk perencanaan, penjadwalan, tracking, dan pelaporan
              proyek konstruksi Sumber Daya Air.
            </p>
          </div>

          {/* === ICON SET SERAGAM â€” Lucide line style, strokeWidth konsisten === */}
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: GitCommit, color: 'blue', title: 'CPM Scheduler', desc: 'Hitung jalur kritis, ES/EF, LS/LF, dan slack secara otomatis dengan akurasi tinggi.' },
              { icon: TrendingUp, color: 'emerald', title: 'Gantt Chart & S-Curve', desc: 'Visualisasi jadwal interaktif + kurva S dengan deviation detection real-time.' },
              { icon: Calculator, color: 'amber', title: 'AHSP & HSD', desc: '508 AHSP lengkap + 110 HSD dengan auto-explosion dan compliance SE 47/2026.' },
              { icon: Gauge, color: 'violet', title: 'EVM Dashboard', desc: 'Metrik SPI, CPI, EAC, dan VAC untuk pantau kinerja proyek secara instan.' },
              { icon: FileText, color: 'rose', title: 'RAB & PDF Profesional', desc: 'Output RAB/RAP/Aktual + PDF siap cetak dengan logo perusahaan dan tanda tangan.' },
              { icon: UserCheck, color: 'teal', title: 'Multi-User & RBAC', desc: 'Kolaborasi tim dengan role-based access control dan isolasi data per organisasi.' },
            ].map(({ icon: Icon, color, title, desc }) => {
              const colorClasses: Record<string, { bg: string; text: string; ring: string }> = {
                blue: { bg: 'bg-blue-50', text: 'text-blue-600', ring: 'ring-blue-100' },
                emerald: { bg: 'bg-emerald-50', text: 'text-emerald-600', ring: 'ring-emerald-100' },
                amber: { bg: 'bg-amber-50', text: 'text-amber-600', ring: 'ring-amber-100' },
                violet: { bg: 'bg-violet-50', text: 'text-violet-600', ring: 'ring-violet-100' },
                rose: { bg: 'bg-rose-50', text: 'text-rose-600', ring: 'ring-rose-100' },
                teal: { bg: 'bg-teal-50', text: 'text-teal-600', ring: 'ring-teal-100' },
              };
              const c = colorClasses[color];
              return (
                <div
                  key={title}
                  className="group relative bg-white rounded-2xl border border-slate-200 p-6 hover:border-emerald-300 hover:shadow-xl hover:shadow-emerald-900/5 transition-all duration-200 hover:-translate-y-0.5"
                >
                  <div className={`w-12 h-12 rounded-xl ${c.bg} ring-1 ${c.ring} flex items-center justify-center mb-4 group-hover:scale-105 transition-transform`}>
                    <Icon className={`h-6 w-6 ${c.text}`} strokeWidth={1.75} />
                  </div>
                  <h3 className="font-bold text-slate-900 mb-2 text-base">{title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================== MANUAL BOOK ============================== */}
      <section id="manual" className="py-20 md:py-28 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-emerald-700 to-teal-800 p-8 md:p-14 shadow-2xl">
            <div className="absolute -top-20 -right-20 h-80 w-80 rounded-full bg-emerald-400/20 blur-3xl" />
            <div className="absolute -bottom-20 -left-20 h-80 w-80 rounded-full bg-teal-400/15 blur-3xl" />
            <div
              className="absolute inset-0 opacity-[0.06]"
              style={{
                backgroundImage:
                  'linear-gradient(rgba(255,255,255,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.5) 1px, transparent 1px)',
                backgroundSize: '32px 32px',
              }}
            />

            <div className="relative z-10 grid lg:grid-cols-[1.3fr,1fr] gap-10 items-center">
              <div>
                <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-md border border-white/25 text-white px-3 py-1 rounded-full text-[11px] font-semibold mb-5">
                  <BookOpen className="h-3 w-3" />
                  DOKUMENTASI LENGKAP
                </div>

                <h2 className="text-3xl md:text-4xl font-extrabold text-white tracking-tight leading-tight mb-4">
                  Manual Book ProManage
                </h2>

                <p className="text-base text-emerald-50/90 leading-relaxed mb-8 max-w-xl">
                  Panduan lengkap dari cara pendaftaran sampai fitur lanjutan â€” disertai
                  screenshot step-by-step. Cocok untuk user baru maupun tim yang baru join.
                </p>

                <div className="grid grid-cols-2 gap-3 mb-8 max-w-md">
                  {['12 Bab lengkap', 'Cover branded', 'Format A4 siap cetak', 'Screenshot tiap langkah'].map((item) => (
                    <div key={item} className="flex items-center gap-2 text-sm text-emerald-50/95">
                      <div className="h-1.5 w-1.5 rounded-full bg-emerald-300 shrink-0" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-3">
                  <Link href="/manual-book.html" target="_blank">
                    <Button size="lg" className="h-12 px-6 bg-white text-emerald-700 hover:bg-emerald-50 shadow-lg w-full sm:w-auto font-semibold">
                      <BookOpen className="h-4 w-4 mr-2" />
                      Buka Manual Book
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  </Link>
                </div>

                <p className="text-xs text-emerald-100/70 mt-4">
                  ðŸ’¡ Tips: Setelah terbuka, tekan <kbd className="bg-white/15 px-1.5 py-0.5 rounded text-[10px] font-mono">Ctrl</kbd> + <kbd className="bg-white/15 px-1.5 py-0.5 rounded text-[10px] font-mono">P</kbd> untuk download sebagai PDF.
                </p>
              </div>

              {/* === 3D MOCKUP â€” shadow dramatis + rotation + glow === */}
              <div className="hidden lg:flex justify-center items-center py-8">
                <div className="relative" style={{ perspective: '1200px' }}>
                  {/* Glow di bawah */}
                  <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 w-72 h-12 rounded-full bg-emerald-400/40 blur-3xl" />

                  {/* Mockup book â€” 3D rotation */}
                  <div
                    className="relative w-64 h-80 rounded-2xl bg-white p-6 flex flex-col items-center justify-between transition-transform duration-500 hover:rotate-0 hover:scale-105"
                    style={{
                      transform: 'rotateY(-12deg) rotateX(6deg) rotateZ(4deg)',
                      boxShadow:
                        '30px 40px 60px -15px rgba(0,0,0,.4), 0 0 0 1px rgba(255,255,255,.5) inset, 0 0 100px -20px rgba(52,211,153,.6)',
                    }}
                  >
                    {/* Spine effect */}
                    <div
                      className="absolute left-0 top-0 bottom-0 w-2 rounded-l-2xl"
                      style={{
                        background: 'linear-gradient(180deg, #059669, #047857, #065f46)',
                        boxShadow: 'inset -2px 0 4px rgba(0,0,0,.2)',
                      }}
                    />

                    <div className="w-full flex flex-col items-center pt-2">
                      <div className="w-16 h-16 rounded-xl flex items-center justify-center mb-3">
                        <Image src="/logo-divisi-infrastruktur-45103c.png" alt="Divisi Infrastruktur" width={50} height={50} className="object-contain logo-3d" />
                      </div>
                      <div className="text-[8px] font-bold text-emerald-700 uppercase tracking-[0.25em]">
                        Divisi
                      </div>
                      <div className="text-[11px] font-extrabold text-slate-900 tracking-widest">
                        INFRASTRUKTUR
                      </div>
                    </div>

                    <div className="text-center">
                      <div className="text-2xl font-extrabold text-slate-900 leading-tight">ProManage</div>
                      <div className="text-sm font-bold text-emerald-600 mt-0.5">Manual Book</div>
                      <div className="h-0.5 w-12 bg-emerald-500 mx-auto mt-3 rounded-full" />
                    </div>

                    <div className="text-[9px] text-slate-400 font-mono tracking-wider">v1.0 Â· Session 38</div>

                    {/* Highlight effect */}
                    <div className="absolute inset-0 rounded-2xl bg-gradient-to-br from-white/20 via-transparent to-transparent pointer-events-none" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================== MULTI-USER ============================== */}
      <section id="about" className="py-20 md:py-28 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-2 gap-12 items-center">
            <div>
              <div className="inline-flex items-center gap-2 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-3 py-1 mb-4">
                <Users className="h-3.5 w-3.5" />
                Multi-User &amp; Multi-Tenant
              </div>
              <h2 className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-4 tracking-tight">
                Kolaborasi Tim Tanpa Batas
              </h2>
              <p className="text-base text-slate-600 mb-8 leading-relaxed">
                Setiap anggota tim login dengan akun Google mereka sendiri. Data antar
                organisasi terisolasi sepenuhnya dengan Row Level Security.
              </p>
              <ul className="space-y-4">
                {[
                  'Login cepat dengan Google OAuth â€” tanpa buat password',
                  'Setiap organisasi punya workspace privat sendiri',
                  'Kolaborasi real-time antar anggota tim',
                  'Role-based access: Owner / Admin / Member',
                  'Super Admin bisa monitor lintas organisasi',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3">
                    <div className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" strokeWidth={2.5} />
                    </div>
                    <span className="text-sm text-slate-700 leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center mb-3">
                    <ShieldCheck className="h-5 w-5 text-emerald-600" strokeWidth={1.75} />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900">100%</div>
                  <div className="text-xs text-slate-500 mt-1">Isolasi Data</div>
                </div>
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm mt-6">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center mb-3">
                    <Zap className="h-5 w-5 text-blue-600" strokeWidth={1.75} />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900">âˆž</div>
                  <div className="text-xs text-slate-500 mt-1">User &amp; Proyek</div>
                </div>
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center mb-3">
                    <Layers className="h-5 w-5 text-amber-600" strokeWidth={1.75} />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900">508</div>
                  <div className="text-xs text-slate-500 mt-1">AHSP Standar PUPR</div>
                </div>
                <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-sm mt-6">
                  <div className="w-10 h-10 rounded-xl bg-violet-50 flex items-center justify-center mb-3">
                    <BarChart3 className="h-5 w-5 text-violet-600" strokeWidth={1.75} />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900">10</div>
                  <div className="text-xs text-slate-500 mt-1">Layer Fitur</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* === CTA SECTION â€” padding vertikal lebih luas === */}
      <section className="py-32 md:py-40 bg-gradient-to-br from-slate-900 to-slate-800 relative overflow-hidden">
        <div className="absolute -top-40 -right-40 h-96 w-96 rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute -bottom-40 -left-40 h-96 w-96 rounded-full bg-teal-500/10 blur-3xl" />
        <div
          className="absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(255,255,255,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.5) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />

        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <div className="w-16 h-16 rounded-2xl ring-white/20 flex items-center justify-center mx-auto mb-8">
            <Image src="/logo-divisi-infrastruktur-45103c.png" alt="Divisi Infrastruktur" width={52} height={52} className="object-contain logo-3d" />
          </div>
          <h2 className="text-3xl md:text-4xl font-extrabold text-white mb-5 tracking-tight">
            Siap Memulai?
          </h2>
          <p className="text-base text-slate-300 mb-12 leading-relaxed max-w-xl mx-auto">
            Daftar sekarang dan rasakan kemudahan mengelola proyek konstruksi SDA dengan
            standar PUPR â€” tanpa biaya, tanpa batasan.
          </p>
          <div className="flex flex-col sm:flex-row justify-center gap-4">
            <Link href="/login">
              <Button size="lg" className="h-12 px-8 text-base bg-white text-slate-900 hover:bg-slate-100 shadow-lg w-full sm:w-auto font-semibold">
                Masuk dengan Google
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </Link>
            <Link href="/manual-book.html" target="_blank">
              <Button size="lg" className="h-12 px-8 text-base bg-white/10 border-2 border-white/40 text-white hover:bg-white/20 backdrop-blur-sm w-full sm:w-auto font-semibold">
                <BookOpen className="h-4 w-4 mr-2" />
                Manual Book
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* ============================== FOOTER ============================== */}
      <footer className="bg-slate-950 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-3 gap-8 mb-8">
            <div className="md:col-span-2">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-11 h-11 rounded-xl flex items-center justify-center.5 ring-white/20">
                  <Image src="/logo-divisi-infrastruktur-45103c.png" alt="Divisi Infrastruktur" width={36} height={36} className="object-contain logo-3d" />
                </div>
                <div>
                  <div className="text-[10px] font-bold text-emerald-300 uppercase tracking-[0.22em] leading-none mb-1">
                    Divisi
                  </div>
                  <div className="text-base font-extrabold tracking-tight leading-none">
                    Infrastruktur
                  </div>
                </div>
              </div>
              <p className="text-sm text-slate-400 leading-relaxed max-w-md">
                Platform manajemen proyek konstruksi Sumber Daya Air sesuai standar
                SE DJBK No. 47/SE/Dk/2026 â€” perencanaan, penjadwalan, tracking, dan
                pelaporan dalam satu tempat.
              </p>
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider mb-4">
                Menu Cepat
              </div>
              <ul className="space-y-2 text-sm">
                <li><Link href="#features" className="text-slate-400 hover:text-emerald-300 transition-colors">Fitur Unggulan</Link></li>
                <li><Link href="/manual-book.html" target="_blank" className="text-slate-400 hover:text-emerald-300 transition-colors">Manual Book</Link></li>
                <li><Link href="/login" className="text-slate-400 hover:text-emerald-300 transition-colors">Masuk / Daftar</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-800 flex flex-col md:flex-row justify-between items-center gap-3">
            <p className="text-xs text-slate-500">
              Â© 2026 Divisi Infrastruktur Â· ProManage Platform
            </p>
            <p className="text-xs text-slate-500 flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              System operational
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
