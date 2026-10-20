# HANDOFF - ProManage (Monorepo Architecture)

**Last updated: 2026-10-20 (Migrasi Total ke Vercel + Cloudflare API Gateway)**

## ARSITEKTUR BARU (DECOUPLED)
- **Frontend & UI**: Vercel (`promanage-frontend.vercel.app`) - Menangani Next.js, React, SSR, dan Client-side routing.
- **Backend API Gateway**: Cloudflare Workers (`promanage-api-gateway.engineringf.workers.dev`) - Menangani logika berat, query Supabase, dan Edge Caching.
- **Database & Auth**: Supabase Tokyo (`rqthayjldcajucennjyt`).
- **Error Tracking**: Sentry (Terpisah: `sentry-frontend` & `sentry-backend`).

## PRODUCTION STATUS
| Item | Value |
|------|-------|
| URL Frontend | https://promanage-frontend.vercel.app |
| URL API Gateway | https://promanage-api-gateway.engineringf.workers.dev |
| Repositori | github.com/PengendaliDivisiInfra/promanage-monorepo |
| Status Frontend | ✅ LIVE (Vercel) |
| Status Backend | ✅ LIVE (Cloudflare Worker) |
| Database | ✅ Migrated to Supabase Tokyo |
| Auth Site URL | ✅ Updated to Vercel URL |

## ATURAN DEPLOY (MONOREPO)
Struktur folder: `/apps/frontend` (Vercel) dan `/apps/backend` (Cloudflare Worker).

1. **Deploy Frontend (Vercel):** Cukup lakukan `git push origin main`. Vercel akan otomatis mendeteksi perubahan di folder `apps/frontend` dan melakukan build.
2. **Deploy Backend (Cloudflare):**
   `cd D:\Projects\promanage-monorepo\apps\backend`
   `wrangler deploy`
3. **JANGAN** menjalankan `wrangler deploy` untuk Frontend. Frontend murni dikelola oleh Vercel.

## BACKLOG (Pekerjaan Selanjutnya)
1. **Restore Data Tasks (CRITICAL):** Beberapa proyek masih memiliki 0 task di database. Lakukan restore tabel `tasks` dari backup lama.
2. **Implementasi EVM Real:** Ganti fungsi dummy di `getEvmTrend` dengan data dari tabel `evm_snapshots`.
3. **Testing API Gateway:** Pindahkan logika fetch dari Server Actions Vercel ke Cloudflare API Gateway jika terjadi bottleneck CPU di Vercel.
