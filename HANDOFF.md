# HANDOFF - ProManage (Monorepo Architecture)

**Last updated: 2026-10-29 (Session 49 - Enterprise Upgrade: IPMR, PMBOK AHSP, & Transparency)**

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
| **S-Curve Chart** | ✅ AKTIF (Dinamis dari tasks + Fallback) |
| **Health Donut** | ✅ SINKRON dengan SPI/CPI EVM Dashboard |
| **IPMR PDF Report** | ✅ **Live (Multi-page F1-F5 via pdf-lib & jspdf)** |
| **Strict Compliance** | ✅ **Live (Pop-up Checklist validasi sebelum cetak PDF)** |
| **Data Lineage & Kop** | ✅ **Live (Nama & Logo Perusahaan otomatis dari Project Settings)** |
| **AHSP PMBOK Engine** | ✅ **Live (Resource Explosion + Waste Factor 3% + Contingency Reserve)** |
| **UI Transparency** | ✅ **Live (InfoTooltip untuk Rumus & Asal Data di EVM/IPMR)** |

## CATATAN PERBAIKAN PENTING (JANGAN DIHAPUS)
1. **Pembersihan Cache**: `admin.ts` dan `server.ts` Supabase wajib menggunakan `cache: 'no-store'` agar data tidak nyangkut saat ganti proyek.
2. **Remount EVM**: `page.tsx` EVM wajib menggunakan `<EVMClient key={projectId} ... />` agar state React ter-reset saat proyek diganti.
3. **S-Curve Fallback**: Jika tabel `evm_snapshots` kosong, grafik akan otomatis menghitung estimasi berdasarkan `start_date` dan `finish_date` dari tabel `tasks`.
4. **Logika Kesehatan**: `getProjectHealth` di `dashboard.ts` menggunakan kalkulasi `getEVMMetrics` (BUKAN jumlah task) untuk menentukan On Track/Behind/Critical.
5. **Realtime Filter**: Hook `useRealtimeTable` wajib digunakan dengan `filter` (misal `project_id=eq.${projectId}`) agar privasi data antar proyek tetap terjaga.
6. **Strict Compliance PDF**: Tombol export PDF di IPMR akan memicu pop-up checklist. Jika ada data yang kosong (misal Narasi belum diisi), PDF hanya bisa dicetak sebagai "Versi Draft".
7. **Data Kop Surat**: Nama dan Logo Perusahaan di PDF diambil dari kolom `company_name` dan `company_logo_url` di tabel `projects` (bukan dari tabel organizations).
8. **Chart.js Register**: Modul `LinearScale`, `CategoryScale`, dll wajib di-register secara manual di file chart (error `"Linear" is not a registered scale` sering muncul jika lupa).

## ROADMAP SELANJUTNYA
### Sprint 4, 5 & 6 (SELESAI)
- [x] **EVM Engine**: Validasi rumus SPI/CPI/EAC + Sentry capture `Division by Zero`.
- [x] **Reporting (Async)**: Cloudflare Queue memproses data asli, upload ke Storage.
- [x] **Real-time Sync**: Menggunakan WebSockets (Supabase Realtime) di Dashboard & Task Sheet.
- [x] **IPMR Reporting**: Penggabungan 5 format IPMR ke 1 file PDF, plus validasi strict mode.
- [x] **AHSP PMBOK**: Implementasi Waste Factor, Contingency Reserve, Variance Warning.
- [x] **Transparansi UI**: Penambahan InfoTooltip untuk formula dan sumber data.

### Sprint 6: Business Logic Lanjutan (SELESAI SEBAGIAN)
- [x] **AHSP**: Penyempurnaan Resource Explosion (Upah, Bahan, Alat) & validasi rumus PMBOK (Waste Factor, Contingency).
- [x] **EVM PMBOK**: Tambahkan unit test untuk memastikan perhitungan SPI, CPI, EAC, VAC, TCPI 100% sesuai standar PMI. (26 Test Passed).
- [x] **UI/UX Tier-1**: Polishing UI RAB, AHSP, Task Sheet, Dashboard agar 100% Dark Mode Compatible & Strict Alignment.
- [ ] **Automated Backup**: Setup cron job backup harian database Supabase. (NEXT)

### Sprint 7: Engineering & Stability (NEXT)
- [ ] **Automated Backup**: Setup cron job backup harian database Supabase.
- [ ] **EVM PMBOK**: Tambahkan unit test untuk memastikan perhitungan SPI, CPI, EAC, VAC, TCPI 100% sesuai standar PMI.
- [ ] **AHSP Enhancement**: Fitur import/export AHSP (CSV/Excel) untuk mempermudah input data.