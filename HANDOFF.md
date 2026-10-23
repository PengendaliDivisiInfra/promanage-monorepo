# HANDOFF - ProManage (Monorepo Architecture)

**Last updated: 2026-10-21 (Session 43 - Enterprise Caching & Strict TypeScript)**

## ARSITEKTUR BARU (DECOUPLED)
- **Frontend & UI**: Vercel (`promanage-frontend.vercel.app`)
- **Backend API Gateway**: Cloudflare Workers (`promanage-api-gateway.engineringf.workers.dev`)
- **Database & Auth**: Supabase Tokyo (`rqthayjldcajucennjyt`)
- **Caching Layer**: Cloudflare KV (`PROMANAGE_CACHE`) untuk data statis (AHSP/HSD)
- **Error Tracking**: Sentry (Terpisah: FE & BE)

## STATUS PRODUCTION
| Item | Value |
|------|-------|
| Frontend | âœ… Vercel (Ready) |
| Backend API | âœ… Cloudflare Worker (Live) |
| Dashboard Toggle | âœ… FIXED (Server-side cookie + Inline State) |
| EVM Chart | âœ… REAL DATA (Source: evm_snapshots) |
| TypeScript Build | âœ… STRICT (ignoreBuildErrors: false) |
| Sentry | âœ… ACTIVE (Fail-safe DSN) |
| **KV Caching** | âœ… **ACTIVE (X-Cache-Status: HIT)** |

## ATURAN DEPLOY (MONOREPO)

### Deploy Frontend (Vercel)
```powershell
cd D:\Projects\promanage-monorepo
git add .
git commit -m "feat: deskripsi perubahan"
git push origin main
```

### Deploy Backend (Cloudflare)
```powershell
cd D:\Projects\promanage-monorepo\apps\backend
wrangler deploy
```

## CATATAN PENTING DEVELOPER
1. **KV Cache Invalidation**: Jika ada perubahan data di tabel master (AHSP/HSD), cache KV harus dihapus manual agar data baru muncul.
   ```powershell
   wrangler kv key delete "master_ahsp_all" --binding=PROMANAGE_CACHE --remote
   ```
2. **Supabase Custom Fetch**: Selalu gunakan custom `fetch` saat inisialisasi `supabase-js` di Cloudflare Workers untuk menghindari error parameter `cache`.

## BACKLOG (Pekerjaan Selanjutnya)
1. **Implementasi Caching Lain**: Terapkan KV caching untuk tabel `master_hsd` dan data statis lainnya.
2. **Cleanup**: Hapus file *testing* yang tidak terpakai jika sudah tidak diperlukan.


---

## ENTERPRISE MODERN CHECKLIST (Last Audit: Session 43)
Berdasarkan rekomendasi arsitektur Enterprise, berikut adalah status terbaru:

### 1. Arsitektur & Fitur Fungsional
- [x] **Decoupled Monorepo**: Vercel + Cloudflare Workers + Supabase.
- [x] **Fitur Konstruksi**: CPM, Gantt, Kurva S, EVM (Format 1-5), OBS/CAM.
- [x] **AHSP & HSD**: Database master terintegrasi.

### 2. Keamanan Tingkat Tinggi (Security)
- [ ] **OAuth2 & MFA**: OAuth jalan, **MFA belum di-enforce** (Perlu setup di Google Workspace/Supabase).
- [ ] **Audit RLS Ketat**: RLS aktif, **Automated Test belum ada** (Perlu Jest/Playwright).
- [ ] **Cloudflare WAF**: WAF default aktif, **Rules OWASP belum di-tuning**.

### 3. Optimalisasi Performa (Ultra-Lightweight)
- [x] **Cloudflare KV/Caching**: Berhasil diimplementasikan untuk master_ahsp (Header X-Cache-Status: HIT).
- [x] **Frontend Bundling**: ignoreBuildErrors dihapus, Strict TypeScript aktif.
- [ ] **Dynamic Imports**: Beberapa komponen sudah, **perlu dipastikan Gantt & EVM** menggunakan 
ext/dynamic.

### 4. Keandalan Sistem & Monitoring
- [x] **Aktivasi Sentry**: Fail-safe DSN terpasang, FE & BE tracking berjalan.
- [ ] **Migrasi DB (CI/CD)**: Folder supabase/migrations siap, **GitHub Actions belum disetup**.

**Last updated: 2026-10-23 (Session 44 - KV Cache HSD & Frontend Optimization)**

## PROGRESS UPDATE (Session 44)
- [x] **KV Caching HSD**: Endpoint `/api/master/hsd` berhasil di-deploy dengan Cloudflare KV Cache.
- [x] **Dynamic Imports**: GanttChart & EVMClient sudah di-wrap dengan `next/dynamic` (ssr: false) -> Vercel Build SUCCESS.
- [ ] **Automated RLS Test**: Playwright test script sudah dibuat di `tests/rls.spec.ts` (Menunggu konfigurasi akun dummy).
- [ ] **GitHub Actions**: Belum disetup.


# HANDOFF - ProManage (Monorepo Architecture)

**Last updated: 2026-10-24 (Session 44 - EVM Refactor, KV Cache HSD, & RLS Test Setup)**

## ARSITEKTUR BARU (DECOUPLED)
- **Frontend & UI**: Vercel (`promanage-frontend.vercel.app`)
- **Backend API Gateway**: Cloudflare Workers (`promanage-api-gateway.engineringf.workers.dev`)
- **Database & Auth**: Supabase Tokyo (`rqthayjldcajucennjyt`)
- **Caching Layer**: Cloudflare KV (`PROMANAGE_CACHE`) untuk data statis (AHSP/HSD)
- **Error Tracking**: Sentry (Terpisah: FE & BE)

## STATUS PRODUCTION
| Item | Value |
|------|-------|
| Frontend | ✅ Vercel (Ready) |
| Backend API | ✅ Cloudflare Worker (Live) |
| Dashboard Toggle | ✅ FIXED (Server-side cookie + Inline State) |
| EVM Chart | ✅ REAL DATA & CAPPED (Max Y-Axis: 1.5) |
| TypeScript Build | ✅ STRICT (ignoreBuildErrors: false) |
| Sentry | ✅ ACTIVE (Fail-safe DSN) |
| **KV Caching** | ✅ **ACTIVE (master_ahsp & master_hsd)** |

## ATURAN DEPLOY (MONOREPO)

### Deploy Frontend (Vercel)
```powershell
cd D:\Projects\promanage-monorepo
git add .
git commit -m "feat: deskripsi perubahan"
git push origin main

cd D:\Projects\promanage-monorepo\apps\backend
npx wrangler deploy

CATATAN PENTING DEVELOPER (JANGAN DIUBAH SEMBARANGAN)
KV Cache Invalidation: Jika ada perubahan data di tabel master (AHSP/HSD), cache KV harus dihapus manual agar data baru muncul.

powershell
wrangler kv key delete "master_ahsp_all" --binding=PROMANAGE_CACHE --remote
wrangler kv key delete "master_hsd_all" --binding=PROMANAGE_CACHE --remote
Supabase Custom Fetch: Selalu gunakan custom fetch saat inisialisasi supabase-js di Cloudflare Workers untuk menghindari error parameter cache.

EVM CPI Sanity Check (FINAL REFACTOR): Di apps/frontend/src/app/actions/evm.ts & dashboard.ts, terdapat validasi isAcValid (Batas minimum AC = 1% dari total RAP/BAC). Ini mencegah error Division by Zero (CPI 3051) saat proyek baru berjalan dan AC belum terisi penuh. Jangan hapus logika ini.

Dynamic Imports: Gantt & EVM menggunakan Client Components. Jangan gunakan next/dynamic dengan ssr: false di dalam file page.tsx (Server Component) karena akan merusak build Vercel. Lakukan dynamic import di dalam file *-Client.tsx atau *-Shell.tsx.

ROADMAP & BACKLOG (Pekerjaan Selanjutnya)
🎯 Sprint 1: Penyelesaian UI & Fitur Analitik
Implementasi Grafik Kurva S (S-Curve):

Saat ini di EVMClient.tsx masih berupa placeholder (kotak kosong).

Tugas: Buat fungsi query di dashboard.ts untuk menarik data deret waktu (month_key, planned_pct, actual_pct) dari tabel evm_snapshots atau daily_progress, lalu render menggunakan Chart.js (Line Chart).

Sinkronisasi Status Kesehatan Proyek:

Saat ini donat "Kesehatan Proyek" di dashboard menghitung persentase jumlah task (Not Started, On Track, dll).

Tugas: Sesuaikan logikanya agar memprioritaskan nilai SPI/CPI proyek secara keseluruhan (sesuai standar PMI) agar tidak kontradiktif dengan grafik EVM.

🛡️ Sprint 2: Keamanan (Security)
Penyelesaian Automated Test RLS (Playwright):

Infrastruktur Playwright sudah terinstall di apps/frontend/tests/rls.spec.ts.

Tugas: Buat 2 akun dummy di Supabase Auth, lalu masukkan email/password-nya ke dalam file test. Jalankan pnpm --filter frontend test:rls.

MFA (Multi-Factor Authentication): Setup di Google Workspace / Supabase.

Cloudflare WAF: Tuning rules OWASP.

⚙️ Sprint 3: CI/CD & Otomatisasi
GitHub Actions (Migrasi Database):

Folder supabase/migrations sudah siap.

Tugas: Buat file .github/workflows/supabase-migrations.yml agar setiap git push ke folder migrasi, database production otomatis ter-update (mencegah schema drift).

Automated Backup: Setup cron job untuk backup database harian.