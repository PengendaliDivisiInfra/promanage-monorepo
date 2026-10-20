# Handoff: Migrasi Arsitektur & Perbaikan Pasca-Migrasi

## Tanggal: 2026-10-21
## Status: RESOLVED / DONE

## Latar Belakang
Aplikasi dimigrasikan dari Monolit Cloudflare ke Decoupled System (Vercel + Cloudflare API Gateway) karena kendala CPU Limit (Error 1102).

## Perbaikan Kritis Dashboard (Session 42-43)
1. **State Toggle**: Mengganti komponen eksternal `ScopeToggle` dengan UI Toggle inline dan menyimpan state di `localStorage` agar tidak reset saat Topbar diganti.
2. **Server-Side Cookie**: `page.tsx` kini membaca `CURRENT_PROJECT_COOKIE` dari server agar data `projectId` selalu valid saat dipass ke `DashboardClient`.
3. **API Filtering**: Menambahkan parameter `?projectId=` ke fungsi-fungsi di `dashboard.ts` agar tidak selalu mengembalikan data agregat (Portfolio).
4. **EVM Real Data**: `getEvmTrend` tidak lagi menggunakan *dummy array*, melainkan menarik data aktual dari tabel `evm_snapshots` di Supabase.

## Catatan Developer (Troubleshooting PowerShell)
### Mengatasi Error "Unexpected Token" saat Update File
Selalu gunakan metode Array of Strings, jangan gunakan `Set-Content`.
```powershell
$lines = @("baris1", "baris2")
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllLines("path\file.md", $lines, $utf8NoBom)
```

### Mengatasi Error Build Vercel (Mojibake / Karakter Aneh)
Gunakan Regex untuk menghapus karakter yang tidak valid:
```powershell
$content = $content -replace "â€”", "-"
```
