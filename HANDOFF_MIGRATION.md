# Handoff: Migrasi Arsitektur Decoupled (Vercel + Cloudflare)

## Tanggal: 2026-10-20
## Status: RESOLVED / DONE

## Latar Belakang
Aplikasi sebelumnya berjalan sebagai Monolit Next.js di Cloudflare Workers (OpenNext). Karena kendala batas CPU (Error 1102/503) saat memuat halaman berat (IPMR, RAB), arsitektur diubah menjadi *Decoupled System*.

## Langkah Migrasi yang Telah Dilakukan
1. **Inisialisasi Monorepo:** Memisahkan folder menjadi `apps/frontend` dan `apps/backend`.
2. **Setup Vercel:**
   - Root Directory diatur ke `apps/frontend`.
   - Build Command: `cd ../.. && pnpm run build`.
   - Install Command: `cd ../.. && pnpm install`.
   - Menambahkan ENV: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `API_GATEWAY_URL`.
3. **Setup Cloudflare Worker Baru:** Membuat `promanage-api-gateway` sebagai *Stateless Backend*.
4. **Integrasi Sentry:** Frontend (Vercel) dan Backend (Cloudflare) memiliki inisialisasi Sentry terpisah.
5. **Update Supabase Auth:** URL Site diarahkan ke `promanage-frontend.vercel.app`.

## Catatan Penting dari Developer (Lessons Learned)
- **File BOM:** Jangan pernah menggunakan PowerShell `Set-Content` untuk file `.json` atau `.css` jika menyebabkan karakter BOM, karena akan merusak build Next.js. Gunakan `[System.IO.File]::WriteAllText` dengan UTF8Encoding tanpa BOM.
- **Path Alias:** Jika memindahkan file, pastikan `tsconfig.json` mengarah ke `"@/*": ["/*"]` bukan `./src/*`.
- **Dependency:** Gunakan `@tanstack/react-table@8.21.2` (bukan v9) karena kode menggunakan API v8.
