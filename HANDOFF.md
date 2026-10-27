# HANDOFF - ProManage (Monorepo Architecture)

**Last updated: 2026-10-27 (Session 46 - Sprint 2 Completed & EVM UI Fixed!)**

## ARSITEKTUR BARU (DECOUPLED)
- **Frontend & UI**: Vercel (`promanage-frontend.vercel.app`)
- **Backend API Gateway**: Cloudflare Workers (`promanage-api-gateway.engineringf.workers.dev`)
- **Database & Auth**: Supabase Tokyo (`rqthayjldcajucennjyt`)
- **Caching Layer**: Cloudflare KV (`PROMANAGE_CACHE`)
- **Error Tracking**: Sentry (Terpisah: FE & BE)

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

## CATATAN PERBAIKAN PENTING (JANGAN DIHAPUS)
1. **Pembersihan Cache**: `admin.ts` dan `server.ts` Supabase wajib menggunakan `cache: 'no-store'` agar data tidak nyangkut saat ganti proyek.
2. **Remount EVM**: `page.tsx` EVM wajib menggunakan `<EVMClient key={projectId} ... />` agar state React ter-reset saat proyek diganti.
3. **S-Curve Fallback**: Jika tabel `evm_snapshots` kosong, grafik akan otomatis menghitung estimasi berdasarkan `start_date` dan `finish_date` dari tabel `tasks`.
4. **Logika Kesehatan**: `getProjectHealth` di `dashboard.ts` menggunakan kalkulasi `getEVMMetrics` (BUKAN jumlah task) untuk menentukan On Track/Behind/Critical.

## ROADMAP SELANJUTNYA
### 🛡️ Sprint 2: Keamanan (Security) - SELESAI
- [x] **Automated RLS Test (Playwright)**: Test berhasil dijalankan (User A tidak bisa akses data User B). Terdapat di `apps/frontend/tests/rls.spec.ts`.

### ⚙️ Sprint 3: CI/CD (Otomatisasi)
- [x] **GitHub Actions (Migrasi DB)**: File workflow sudah dibuat di `.github/workflows/supabase-migrations.yml`.
- [ ] **Automated Backup**: Setup cron job backup harian. (TARGET BERIKUTNYA)

## ENTERPRISE TRANSFORMATION ROADMAP
### Phase 1: DevSecOps & Shift-Left Security (SELESAI)
- [x] **Repo Hygiene**, **Dependency Audit**, **ESLint Flat Config**, **CI Pipeline**, **DAST Pipeline**.

### Phase 2: Zero Trust & API Gateway (SELESAI)
- [x] **Upstash Redis**, **NextAuth v5**, **Rate Limiter Middleware**, **SSO Integration (Auth0)**.
*Catatan: Kong, OIDC Azure AD, dan Redis Cluster di-skip karena alasan biaya.*

### Phase 3: Observability & Full-Stack Monitoring (SELESAI)
- [x] **Structured Logging (Pino)**, **Enhanced Health Check**, **Sentry Tags**, **UptimeRobot**.

### Phase 4: Event-Driven Architecture (SELESAI)
- [x] **Cloudflare Queues**, **Producer Endpoint (`202 Accepted`)**, **Consumer Worker**.

## ROADMAP BISNIS (NEXT SPRINT)
### Sprint 4: Core Engineering Features (NEXT)
- [ ] **EVM Engine**: Validasi rumus SPI/CPI/EAC sesuai PMBOK (tambahkan *unit test* & *Sentry capture* jika terjadi *division by zero*).
- [ ] **AHSP**: Penyempurnaan Resource Explosion (Upah, Bahan, Alat).
- [ ] **Reporting (Async)**: Implementasi trigger Cloudflare Queue untuk Generate Laporan PDF/IPMR & Ekspor Excel (saat ini masih simulasi).
- [ ] **UI/UX**: Tambahkan toast notification "Processing..." dan polling status untuk job async.
