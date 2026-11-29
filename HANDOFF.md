# HANDOFF - ProManage (Monorepo Architecture)

**Last updated: 2026-11-29 (Session 51 - Enterprise Hardening, Formula Audit, & 100% Green DevSecOps)**
**Current Stable Release: `v1.0.0`**

## ARSITEKTUR PRODUKSI (DECOUPLED)
- **Frontend & UI**: Next.js 16.4.6 (Turbopack) di Vercel (`promanage-frontend.vercel.app`)
- **Backend API Gateway**: Cloudflare Workers (`promanage-api-gateway.engineringf.workers.dev`)
- **Database & Auth**: Supabase Tokyo (`rqthayjldcajucennjyt`) + NextAuth/Auth0
- **Caching & Rate Limit**: Cloudflare KV (`PROMANAGE_CACHE`) + Upstash Redis Sliding Window
- **Error Tracking**: Sentry (Terpisah: FE & BE)
- **Real-time Engine**: Supabase Realtime (WebSockets)

## STATUS PRODUCTION & DEVSECOPS (100% GREEN)
| Item | Status | Keterangan |
|------|--------|------------|
| Frontend (Vercel) | ✅ Live (`Ready`) | Next.js `16.4.6`, 6 OWASP Security Headers, zero build warnings |
| Backend API (Cloudflare) | ✅ Live (`7c5cd004`) | JWT/RBAC auth, multi-page PDF, 7-day Signed URL |
| TypeScript Build | ✅ STRICT | `ignoreBuildErrors: false`, 0 error |
| Database RBAC & RLS | ✅ Strict | `20261129000000_enterprise_rbac_rls.sql` (Super Admin > Owner > Member > Viewer) |
| Unit Testing (Vitest) | ✅ 32/32 Passed | `evm-utils` (9), `scheduler` (17), `executive-forecast` (3), `produktivitas` (3) |
| Security Audit (SAST) | ✅ 0 High / 0 Critical | `audit-ci` lulus (`next@16.4.6`, `xlsx@0.20.3`, `undici >= 7.30.1`) |
| OWASP ZAP DAST Scan | ✅ Passing | Baseline scan harian + `.zap/rules.tsv` |
| Database Backup | ✅ Passing | Cron harian `pg_dump` PostgreSQL 17 via Docker & Session Pooler IPv4 (retensi 14 hari) |
| Supabase Migrations CI | ✅ Passing | `supabase/setup-cli@v3` bebas rate limit GitHub API |
| UI/UX Tier-1 | ✅ Standardized | Glassmorphism, Deep Charcoal Dark Mode, `tabular-nums`, `print:hidden` background |

## CATATAN PERBAIKAN PENTING (JANGAN DIHAPUS)
1. **Pembersihan Cache & Privasi CDN**: `admin.ts` dan `server.ts` wajib memakai `cache: 'no-store'`, dan `next.config.ts` mengunci `Cache-Control: private, no-store, max-age=0` (JANGAN pasang `public, s-maxage` pada rute terautentikasi).
2. **Standar RBAC Server Actions**: Seluruh mutasi/baca data sensitif yang memakai `createAdminClient()` wajib memanggil `auth()` + `assertProjectAccess(userId, projectId, minRole)` di server.
3. **Remount & Sinkronisasi Proyek**: `page.tsx` EVM wajib memakai `<EVMClient key={projectId} ... />`, dan `ProjectSwitcher` menyinkronkan URL rute dinamis (`/[projectId]`) saat proyek diganti.
4. **Konsistensi Rumus EVM**: `actions/evm.ts` dan modul IPMR wajib memakai `leafTasks` (`is_summary = false`) serta `classifySpi`/`classifyCpi`/`computePv` dari `lib/ipmr/evm-utils.ts`. S-Curve fallback berbobot biaya (BAC) dan berhenti di bulan berjalan.
5. **Proteksi Biaya Aktual AHSP**: `explodeTaskResources()` hanya memperbarui rencana (`cost` / BAC) secara default dan **tidak boleh** menimpa `actual_cost` lapangan yang sudah berjalan.
6. **Dimensi Rumus Alat & Pompa**: `dump_truck` menggunakan `V` (ton) / `D` (ton/m3) -> m3/jam; kurva pompa sentrifugal menggunakan model parabolik H(Q) = H0 - kQ^2 melalui (Q_rated, H_rated).
7. **Zona Waktu Target Harian**: Konversi `recorded_at` ke tanggal lokal wajib memakai `Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' })` agar tidak bergeser di server UTC.
8. **Strict Compliance PDF & Kop Surat**: Ekspor PDF IPMR F1-F5 memvalidasi kelengkapan data (stempel *Draft* jika belum lengkap); kop surat diambil dari `projects.company_*` dengan fallback `organizations`.
9. **Glassmorphism & Tema**: Gunakan `pm-glass-card` dan token semantik (`bg-card/30`, `border-border`, `text-muted-foreground`). Hindari `bg-white`/`bg-gray-50` hardcoded.
10. **Encoding & Package Manager**: Root `.gitattributes` mengunci LF; `packageManager` diselaraskan di `pnpm@8.15.0` (sinkron dengan `pnpm-lock.yaml`). Jalankan `pnpm --filter frontend test` sebelum push.

## ROADMAP & STATUS SPRINT
### Sprint 4, 5, 6 & 7 (SELESAI)
- [x] **EVM & IPMR Engine**: Validasi SPI/CPI/EAC/ETC/VAC/TCPI + multi-page PDF F1-F5.
- [x] **Enterprise RBAC & Strict RLS**: Migrasi multi-role PostgreSQL + hardening `indirect-costs`, `daily-target`, `evm`, dan Worker API Gateway.
- [x] **Automated Backup & DevSecOps**: Backup harian PostgreSQL 17, OWASP ZAP DAST, SAST 0 High/Critical, Vitest di CI, dan `setup-cli@v3`.
- [x] **Formula & UI Hardening**: Proteksi `actual_cost` AHSP, koreksi dimensi `dump_truck`, kurva pompa parabolik + Dark Mode, pembersihan 50+ file `.bak`/`.preRLS` & `/api/debug`.
- [x] **Unit Testing**: 32/32 tests lulus (EVM Utils, Executive Forecast, CPM Scheduler, Produktivitas Alat).

### Sprint 8: Scalability & Governance (NEXT)
- [ ] **GitHub Governance**: Aktifkan Branch Protection pada `main` (wajib lulus `build-and-test`) & kunci `AUTH_URL`/`NEXTAUTH_URL` produksi di Vercel.
- [ ] **Backend Automated CD**: Tambahkan workflow deploy otomatis `apps/backend` (Cloudflare Workers) agar sinkron dengan Vercel dan hindari API drift.
- [ ] **Modularisasi God Files**: Pecah `actions/dashboard.ts` (54 KB), `TaskSheet.tsx` (52 KB), dan `actions/ahsp.ts` (32 KB) menjadi modul domain terpisah.
- [ ] **AHSP Enhancement**: Penyempurnaan import/export AHSP (CSV/Excel) dan migrasi bertahap dari `xlsx` ke `exceljs`.