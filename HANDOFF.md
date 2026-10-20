# HANDOFF - ProManage (Monorepo Architecture)

**Last updated: 2026-10-20 (Session 42 - OBS CAM, UI Fixes, & Stabilization)**

## ARSITEKTUR BARU (DECOUPLED)
- **Frontend & UI**: Vercel (``promanage-frontend.vercel.app``) - Menangani Next.js, React, SSR, dan Client-side routing.
- **Backend API Gateway**: Cloudflare Workers (``promanage-api-gateway.engineringf.workers.dev``) - Menangani logika berat, query Supabase, dan Edge Caching.
- **Database & Auth**: Supabase Tokyo (``rqthayjldcajucennjyt``).
- **Error Tracking**: Sentry (Terpisah: ``sentry-frontend`` & ``sentry-backend``).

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
| EVMS Standard | ✅ NDIA / ANSI-EIA-748 Compliant (Format 1-5) |

## FITUR TERBARU (SESSION 42)
1. **Navigasi IPMR Format 1-5**: Tab navigasi di halaman IPMR sudah muncul dan berfungsi.
2. **OBS & CAM Name**: Standar ANSI-EIA-748 mewajibkan penanggung jawab (Control Account Manager). UI Bulk Assign OBS sekarang memiliki kolom input CAM.
3. **UNASSIGNED Bucket (ERR-99)**: Task tanpa OBS otomatis masuk ke bucket sistem untuk peringatan audit.

## ATURAN DEPLOY (MONOREPO - STEP BY STEP POWERSHELL)
Struktur folder: ``/apps/frontend`` (Vercel) dan ``/apps/backend`` (Cloudflare Worker).

### Deploy Frontend (Vercel)
Vercel terhubung otomatis ke GitHub. Cukup push perubahan dari lokal:
```powershell
cd D:\Projects\promanage-monorepo
git add .
git commit -m "feat: deskripsi perubahan"
git push origin main
```

### Deploy Backend (Cloudflare)
Jika ada perubahan logika di folder ``apps/backend``, deploy manual via Wrangler:
```powershell
cd D:\Projects\promanage-monorepo\apps\backend
wrangler deploy
```

## BACKLOG (Pekerjaan Selanjutnya)
1. **Restore Data Tasks (CRITICAL)**: Beberapa proyek (seperti Irigasi) memiliki 0 task di database baru. Lakukan restore via Import RAB atau backup SQL jika tersedia.
2. **Implementasi EVM Real**: Ganti fungsi dummy di ``getEvmTrend`` dengan data dari tabel ``evm_snapshots``.
3. **Aktifkan Sentry**: Ubah ``disable: true`` menjadi ``false`` di ``next.config.ts``.
4. **Cleanup TypeScript**: Hapus ``typescript: { ignoreBuildErrors: true }`` di ``next.config.ts`` dan perbaiki sisa error TS.
