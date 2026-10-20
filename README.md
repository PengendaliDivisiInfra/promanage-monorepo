# ProManage - Integrated Project Management System

![Vercel](https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)
![Cloudflare](https://img.shields.io/badge/Cloudflare-F38020?style=for-the-badge&logo=Cloudflare&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Next.js](https://img.shields.io/badge/next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)

ProManage adalah platform manajemen proyek konstruksi Sumber Daya Air (SDA) yang modern. Sistem ini menggunakan arsitektur **Decoupled Monorepo** yang memisahkan Frontend (Vercel) dan Backend (Cloudflare).

## Arsitektur Sistem
- **Frontend**: Next.js 16 (React) di **Vercel**. Menangani UI/UX, SSR, dan *Client-side routing*.
- **Backend**: **Cloudflare Workers** (Edge API). Menangani logika data dan *caching*.
- **Database & Auth**: **Supabase** (PostgreSQL Tokyo).
- **Error Tracking**: **Sentry** (Terpisah untuk FE & BE).

## Struktur Repositori
```text
promanage-monorepo/
├── apps/
│   ├── frontend/       # Aplikasi Next.js (Vercel)
│   └── backend/        # Cloudflare Worker (API Gateway)
├── pnpm-workspace.yaml # Konfigurasi Monorepo
├── package.json        # Root package
└── HANDOFF.md          # Dokumentasi status & backlog
```

---

## Panduan Development (Windows / PowerShell)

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
Buat file `apps/frontend/.env.local` dan isi Environment Variables:
```env
NEXT_PUBLIC_SUPABASE_URL=https://rqthayjldcajucennjyt.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
NEXT_PUBLIC_API_GATEWAY_URL=http://localhost:8787
```
Jalankan server lokal via PowerShell:
```powershell
pnpm --filter frontend dev
```
Akses di `http://localhost:3000`.

### 3. Menjalankan Backend (Cloudflare Worker)
Buat file `apps/backend/.dev.vars` dan isi:
```env
SUPABASE_URL=https://rqthayjldcajucennjyt.supabase.co
SUPABASE_ANON_KEY=eyJ...
SENTRY_DSN=https://...
API_GATEWAY_URL=http://localhost:8787
```
Jalankan server Worker lokal via PowerShell:
```powershell
cd apps/backend
wrangler dev
```
Akses di `http://localhost:8787`.

---

## Panduan Deployment (Step-by-Step)

### 1. Frontend (Vercel) - Otomatis via GitHub
Setiap kali Anda melakukan `git push` ke branch `main`, Vercel akan otomatis melakukan *build* dan *deploy*.
```powershell
cd D:\Projects\promanage-monorepo
git add .
git commit -m "pesan commit"
git push origin main
```

### 2. Backend (Cloudflare) - Manual via Wrangler
Jika ada perubahan logika di folder `apps/backend`, deploy manual:
```powershell
cd D:\Projects\promanage-monorepo\apps\backend
wrangler deploy
```

---

## Troubleshooting (Panduan Perbaikan Error via PowerShell)

### 1. Error: SyntaxError: Unexpected token (Karakter BOM)
* **Penyebab**: File `.json` atau `.css` memiliki karakter BOM tak terlihat yang merusak Next.js.
* **Solusi**: Gunakan skrip PowerShell khusus untuk menulis ulang file tanpa BOM:
```powershell
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllText("$PWD\package.json", $content, $utf8NoBom)
```

### 2. Error: Export getCoreRowModel does not exist
* **Penyebab**: Versi `@tanstack/react-table` salah (v9).
* **Solusi**: Downgrade via PowerShell:
```powershell
cd apps/frontend
pnpm add @tanstack/react-table@8.21.2 -E
```

### 3. Error: Cannot resolve shadcn/tailwind.css
* **Penyebab**: Baris import tidak valid di `globals.css`.
* **Solusi**: Hapus baris tersebut dan ganti dengan `@import "tailwindcss";` (gunakan VS Code).

### 4. Error: Karakter Mojibake (ðŸ“) pada Teks UI
* **Penyebab**: Karakter Emoji rusak akibat perbedaan encoding (UTF-8 vs ANSI).
* **Solusi**: Gunakan PowerShell Regex untuk menghapus blok karakter rusak:
```powershell
$content = $content -replace '\{isSum && <span>.*?</span>\}', ''
```

### 5. Error: Login Gagal / Redirect ke Domain Lama
* **Penyebab**: Konfigurasi Supabase Auth masih mengarah ke domain Cloudflare lama.
* **Solusi**: Buka Supabase -> Authentication -> URL Configuration. Ubah *Site URL* menjadi `https://promanage-frontend.vercel.app`.

---
*Dikembangkan dan dipelihara oleh Divisi Infrastruktur.*
