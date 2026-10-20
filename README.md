# ðŸ—ï¸ ProManage - Integrated Project Management System

![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)
![Cloudflare](https://img.shields.io/badge/Cloudflare-F38020?style=for-the-badge&logo=Cloudflare&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Next.js](https://img.shields.io/badge/next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)

ProManage adalah platform manajemen proyek konstruksi Sumber Daya Air (SDA) yang modern. Sistem ini menggunakan arsitektur **Decoupled Monorepo** yang memisahkan Frontend (Vercel) dan Backend (Cloudflare).

## ðŸ›ï¸ Arsitektur Sistem
- **Frontend**: Next.js 16 (React) di **Vercel**. Menangani UI/UX, SSR, dan *Client-side routing*.
- **Backend**: **Cloudflare Workers** (Edge API). Menangani logika data dan *caching*.
- **Database & Auth**: **Supabase** (PostgreSQL Tokyo).
- **Error Tracking**: **Sentry** (Terpisah untuk FE & BE).

## ðŸ“ Struktur Repositori
```text
promanage-monorepo/
â”œâ”€â”€ apps/
â”‚   â”œâ”€â”€ frontend/       # Aplikasi Next.js (Vercel)
â”‚   â””â”€â”€ backend/        # Cloudflare Worker (API Gateway)
â”œâ”€â”€ pnpm-workspace.yaml # Konfigurasi Monorepo
â”œâ”€â”€ package.json        # Root package
â””â”€â”€ HANDOFF.md          # Dokumentasi status & backlog
```

---

## ðŸ’» Panduan Development (Windows / PowerShell)

### Prasyarat
Pastikan Anda sudah menginstal **Node.js v20+**, **pnpm**, dan **Wrangler CLI**.
Buka PowerShell sebagai Administrator, lalu jalankan:
```powershell
npm install -g pnpm wrangler
```

### 1. Instalasi Awal (Hanya Sekali)
```powershell
git clone https://github.com/PengendaliDivisiInfra/promanage-monorepo.git
cd promanage-monorepo
pnpm install
```

### 2. Menjalankan Frontend (Next.js)
Frontend membutuhkan Environment Variables. Buat file `apps/frontend/.env.local` dan isi:
```env
NEXT_PUBLIC_SUPABASE_URL=https://rqthayjldcajucennjyt.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
NEXT_PUBLIC_API_GATEWAY_URL=http://localhost:8787
```
Jalankan server lokal:
```powershell
pnpm --filter frontend dev
```
Akses di `http://localhost:3000`.

### 3. Menjalankan Backend (Cloudflare Worker)
Buat file `apps/backend/.dev.vars` dan isi dengan:
```env
SUPABASE_URL=https://rqthayjldcajucennjyt.supabase.co
SUPABASE_ANON_KEY=eyJ...
SENTRY_DSN=https://...
API_GATEWAY_URL=http://localhost:8787
```
Jalankan server Worker lokal:
```powershell
cd apps/backend
wrangler dev
```
Akses di `http://localhost:8787`.

---

## â˜ï¸ Panduan Deployment

### 1. Frontend (Vercel) - Otomatis
Setiap kali Anda melakukan `git push origin main`, Vercel akan otomatis melakukan *build* dan *deploy* (karena Root Directory diatur ke `apps/frontend`).

### 2. Backend (Cloudflare) - Manual
Jika ada perubahan logika di folder `apps/backend`, Anda harus deploy manual:
```powershell
cd apps/backend
wrangler deploy
```

---

## ðŸš‘ Troubleshooting (Panduan Perbaikan Error)

Berikut adalah error yang pernah terjadi saat migrasi dan cara memperbaikinya:

### 1. Error: SyntaxError: Unexpected token (Karakter BOM)
* **Penyebab**: File `.json` atau `.css` dibuat menggunakan PowerShell `Set-Content` yang menyisipkan karakter BOM (Byte Order Mark).
* **Solusi**: Jangan gunakan `Set-Content`. Gunakan `[System.IO.File]::WriteAllText` dengan UTF8Encoding tanpa BOM.

### 2. Error: Export getCoreRowModel does not exist
* **Penyebab**: Versi `@tanstack/react-table` yang terinstal adalah v9, sedangkan kode menggunakan API v8.
* **Solusi**: Jalankan `pnpm add @tanstack/react-table@8.21.2 -E` di folder `apps/frontend`.

### 3. Error: Cannot resolve shadcn/tailwind.css
* **Penyebab**: Terdapat baris `@import "shadcn/tailwind.css";` di `globals.css` yang tidak valid.
* **Solusi**: Hapus baris tersebut dan ganti dengan `@import "tailwindcss";`.

### 4. Error: Supabase Admin Client Error: Missing URL or API Key
* **Penyebab**: File Server Action membutuhkan `SUPABASE_SERVICE_ROLE_KEY`.
* **Solusi**: Tambahkan ENV `SUPABASE_SERVICE_ROLE_KEY` di dashboard Vercel (Settings -> Environment Variables).

### 5. Error: Login Gagal / Redirect ke Domain Lama
* **Penyebab**: Konfigurasi Supabase Auth masih mengarah ke domain Cloudflare lama.
* **Solusi**: Buka Supabase -> Authentication -> URL Configuration. Ubah *Site URL* menjadi `https://promanage-frontend.vercel.app`.

---
*Dikembangkan dan dipelihara oleh Divisi Infrastruktur.*
