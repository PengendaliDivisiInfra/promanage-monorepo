# HANDOFF - ProManage (Monorepo Architecture)

**Last updated: 2026-10-21 (Session 43 - Real EVM, Data Restore, UI Polish)**

## ARSITEKTUR BARU (DECOUPLED)
- **Frontend & UI**: Vercel (`promanage-frontend.vercel.app`)
- **Backend API Gateway**: Cloudflare Workers (`promanage-api-gateway.engineringf.workers.dev`)
- **Database & Auth**: Supabase Tokyo (`rqthayjldcajucennjyt`)
- **Error Tracking**: Sentry (Terpisah: FE & BE)

## PRODUCTION STATUS
| Item | Value |
|------|-------|
| URL Frontend | https://promanage-frontend.vercel.app |
| URL API Gateway | https://promanage-api-gateway.engineringf.workers.dev |
| Dashboard Toggle | ✅ FIXED (Server-side cookie + Inline State) |
| OBS & CAM | ✅ LIVE (NDIA / ANSI-EIA-748 Compliant) |
| EVM Chart | ✅ REAL DATA (Source: evm_snapshots) |
| Data Tasks | ✅ Restored (Injected via SQL for testing) |

## ATURAN DEPLOY (MONOREPO - STEP BY STEP POWERSHELL)
Struktur folder: `/apps/frontend` (Vercel) dan `/apps/backend` (Cloudflare Worker).

### Deploy Frontend (Vercel)
Vercel terhubung otomatis ke GitHub. Cukup push perubahan dari lokal:
```powershell
cd D:\Projects\promanage-monorepo
git add .
git commit -m "feat: deskripsi perubahan"
git push origin main
```

### Deploy Backend (Cloudflare)
Jika ada perubahan logika di folder `apps/backend`, deploy manual via Wrangler:
```powershell
cd D:\Projects\promanage-monorepo\apps\backend
wrangler deploy
```

## BACKLOG (Pekerjaan Selanjutnya)
1. **Implementasi Portofolio Riil**: Koneksi ke API terpisah untuk multi-proyek.
2. **Aktivasi Sentry**: Ubah `disable: true` menjadi `false` di `next.config.ts`.
3. **Cleanup TypeScript**: Hapus `ignoreBuildErrors: true` di `next.config.ts`.
