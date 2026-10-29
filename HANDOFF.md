# HANDOFF - ProManage (Monorepo Architecture)

**Last updated: 2026-10-29 (Session 48 - Sprint 4 & 5 Complete + Real-Time Enterprise!)**

## ARSITEKTUR BARU (DECOUPLED)
- **Frontend & UI**: Vercel (`promanage-frontend.vercel.app`)
- **Backend API Gateway**: Cloudflare Workers (`promanage-api-gateway.engineringf.workers.dev`)
- **Database & Auth**: Supabase Tokyo (`rqthayjldcajucennjyt`)
- **Caching Layer**: Cloudflare KV (`PROMANAGE_CACHE`)
- **Error Tracking**: Sentry (Terpisah: FE & BE)
- **Real-time Engine**: Supabase Realtime (WebSockets)

## STATUS PRODUCTION (STABLE)
| Item | Value |
|------|-------|
| Frontend | ✅ Vercel (Ready) |
| Backend API | ✅ Cloudflare Worker (Live) |
| TypeScript Build | ✅ STRICT (ignoreBuildErrors: false) |
| **S-Curve Chart** | ✅ **AKTIF (Dinamis dari tasks + Fallback)** |
| **Health Donut** | ✅ **SINKRON dengan SPI/CPI EVM Dashboard** |
| **Project Sync** | ✅ **FIXED (Ganti proyek langsung merubah data di EVM & Dashboard)** |
| **EVM UI Cleanup** | ✅ **FIXED (Placeholder S-Curve dihapus, Chart.js dipindah ke top-level)** |
| **Async Reporting** | ✅ **Cloudflare Queue + Excel (XLSX) Upload ke Supabase Storage** |
| **Real-time Updates** | ✅ **Supabase Realtime (Dashboard, TaskSheet, AHSP otomatis terupdate)** |

## CATATAN PERBAIKAN PENTING (JANGAN DIHAPUS)
1. **Pembersihan Cache**: `admin.ts` dan `server.ts` Supabase wajib menggunakan `cache: 'no-store'` agar data tidak nyangkut saat ganti proyek.
2. **Remount EVM**: `page.tsx` EVM wajib menggunakan `<EVMClient key={projectId} ... />` agar state React ter-reset saat proyek diganti.
3. **S-Curve Fallback**: Jika tabel `evm_snapshots` kosong, grafik akan otomatis menghitung estimasi berdasarkan `start_date` dan `finish_date` dari tabel `tasks`.
4. **Logika Kesehatan**: `getProjectHealth` di `dashboard.ts` menggunakan kalkulasi `getEVMMetrics` (BUKAN jumlah task) untuk menentukan On Track/Behind/Critical.
5. **Realtime Filter**: Hook `useRealtimeTable` wajib digunakan dengan `filter` (misal `project_id=eq.${projectId}`) agar privasi data antar proyek tetap terjaga.

## ROADMAP SELANJUTNYA
### Sprint 4 & 5: Core Engineering (SELESAI)
- [x] **EVM Engine**: Validasi rumus SPI/CPI/EAC + Sentry capture `Division by Zero`.
- [x] **Reporting (Async)**: Cloudflare Queue memproses data asli, upload ke Storage `reports`, dan simpan log ke tabel `generated_reports`. (Output: Excel XLSX).
- [x] **UI/UX**: Toast notification `Processing...` dan fungsi *polling* via Supabase Client di `AsyncReportButton.tsx`.
- [x] **Real-time Sync**: Menggunakan WebSockets (Supabase Realtime) di Dashboard & Task Sheet.

### Sprint 6: Business Logic Lanjutan (NEXT)
- [ ] **AHSP**: Penyempurnaan Resource Explosion (Upah, Bahan, Alat) & validasi rumus PMBOK.
- [ ] **Reporting (Enhancement)**: Mengganti output CSV/Excel sederhana di Cloudflare Worker menjadi **PDF/IPMR asli** menggunakan `jspdf`.
- [ ] **Automated Backup**: Setup cron job backup harian database Supabase.
- [ ] **EVM PMBOK**: Tambahkan unit test untuk memastikan perhitungan SPI, CPI, EAC, VAC, TCPI 100% sesuai standar PMI.
