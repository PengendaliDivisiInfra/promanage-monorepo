# HANDOFF - ProManage (Monorepo Architecture)

**Last updated: 2026-10-29 (Session 50 - Enterprise UI/UX, Glassmorphism, & Unit Testing)**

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
| **UI/UX Tier-1** | ✅ **True Glassmorphism (Frosted Glass), Deep Charcoal Dark Mode, Strict Alignment (tabular-nums)** |
| **Data Grid** | ✅ **Sticky Columns (ID, WBS, Aksi) + Virtualization Ready** |
| **Unit Testing** | ✅ **26 Tests Passed (EVM PMBOK & CPM Scheduler via Vitest)** |
| **AHSP Engine** | ✅ **PMBOK Cost Aggregation (Waste Factor, Contingency, Variance)** |
| **IPMR PDF** | ✅ **Multi-page F1-F5 via pdf-lib, strict compliance checklist** |

## CATATAN PERBAIKAN PENTING (JANGAN DIHAPUS)
1. **Pembersihan Cache**: `admin.ts` dan `server.ts` Supabase wajib menggunakan `cache: 'no-store'` agar data tidak nyangkut saat ganti proyek.
2. **Remount EVM**: `page.tsx` EVM wajib menggunakan `<EVMClient key={projectId} ... />` agar state React ter-reset saat proyek diganti.
3. **S-Curve Fallback**: Jika tabel `evm_snapshots` kosong, grafik akan otomatis menghitung estimasi berdasarkan `start_date` dan `finish_date` dari tabel `tasks`.
4. **Logika Kesehatan**: `getProjectHealth` di `dashboard.ts` menggunakan kalkulasi `getEVMMetrics` (BUKAN jumlah task) untuk menentukan On Track/Behind/Critical.
5. **Realtime Filter**: Hook `useRealtimeTable` wajib digunakan dengan `filter` (misal `project_id=eq.${projectId}`) agar privasi data antar proyek tetap terjaga.
6. **Strict Compliance PDF**: Tombol export PDF di IPMR akan memicu pop-up checklist. Jika ada data yang kosong, PDF hanya bisa dicetak sebagai "Versi Draft".
7. **Data Kop Surat**: Nama dan Logo Perusahaan di PDF diambil dari kolom `company_name` dan `company_logo_url` di tabel `projects`.
8. **Chart.js Register**: Modul `LinearScale`, `CategoryScale`, dll wajib di-register secara manual di file chart.
9. **Glassmorphism (UI)**: Menggunakan class `pm-glass-card` dengan `backdrop-blur`. *JANGAN* gunakan warna solid `bg-white` atau `bg-gray-50` pada Container/Tabel. Gunakan `bg-card/30` atau `bg-transparent`. Sticky columns wajib menggunakan `bg-card` solid agar teks tidak tumpang tindih.
10. **Unit Test**: Jalankan `pnpm test` di folder `apps/frontend` untuk memverifikasi logika PMBOK.

## ROADMAP SELANJUTNYA
### Sprint 4, 5 & 6 (SELESAI)
- [x] **EVM Engine**: Validasi rumus SPI/CPI/EAC + Sentry capture `Division by Zero`.
- [x] **Reporting**: Multi-page PDF IPMR, Cloudflare Queue (Async), Excel Upload.
- [x] **Real-time Sync**: Menggunakan WebSockets (Supabase Realtime).
- [x] **AHSP PMBOK**: Waste Factor, Contingency, Variance Warning.
- [x] **UI/UX Enterprise**: Glassmorphism, Dark/Light Mode, Sticky Grid.
- [x] **Unit Testing**: Vitest setup untuk EVM & Scheduler (26 Test Lulus).

### Sprint 7: Engineering & Stability (NEXT)
- [ ] **Automated Backup**: Setup cron job backup harian database Supabase.
- [ ] **EVM PMBOK**: Tambahkan test untuk logic di `build-executive-forecast.ts` (EAC/VAC/TCPI).
- [ ] **AHSP Enhancement**: Fitur import/export AHSP (CSV/Excel) untuk mempermudah input data.
