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
| Frontend | ✅ Vercel (Ready) |
| Backend API | ✅ Cloudflare Worker (Live) |
| Dashboard Toggle | ✅ FIXED (Server-side cookie + Inline State) |
| EVM Chart | ✅ REAL DATA (Source: evm_snapshots) |
| TypeScript Build | ✅ STRICT (ignoreBuildErrors: false) |
| Sentry | ✅ ACTIVE (Fail-safe DSN) |
| **KV Caching** | ✅ **ACTIVE (X-Cache-Status: HIT)** |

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
