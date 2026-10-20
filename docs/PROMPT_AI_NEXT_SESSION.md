# 📋 PROMPT PROFESIONAL UNTUK CHAT AI BARU (ProManage)

> **Cara Pakai:** Buka sesi chat AI baru, lalu *Copy-Paste* seluruh teks di bawah ini. Jangan lupa untuk melampirkan file ``HANDOFF.md`` dan ``HANDOFF_MIGRATION.md`` ke dalam chat tersebut.

---

Halo! Saya ingin melanjutkan pengembangan proyek "ProManage" (Sistem Manajemen Proyek Konstruksi SDA). 

Saya telah melampirkan file HANDOFF.md dan HANDOFF_MIGRATION.md yang berisi seluruh konteks, arsitektur, dan status terbaru proyek ini. Tolong baca dan pahami kedua file tersebut terlebih dahulu.

Sebagai ringkasan, kita baru saja menyelesaikan fase "Enterprise Hardening":
1. **Arsitektur Decoupled**: Frontend (Vercel/Next.js 16) + Backend API Gateway (Cloudflare Workers) + Database (Supabase Tokyo).
2. **Strict TypeScript**: ``ignoreBuildErrors`` sudah dihapus, kode 100% strict.
3. **Sentry**: Sudah aktif (Fail-safe) untuk Frontend & Backend.
4. **Caching**: Cloudflare KV Caching sudah aktif untuk data master (AHSP).
5. **Fitur**: EVM (Format 1-5), OBS/CAM, Gantt, CPM sudah berjalan.

Tugas kita hari ini adalah menyelesaikan "Sisa Backlog" yang ada di HANDOFF.md, antara lain:
- *[Pilih salah satu atau sebutkan semua yang ingin dikerjakan, misal: Setup CI/CD Migrasi DB via GitHub Actions / Konfigurasi Cloudflare WAF / Implementasi Dynamic Imports]*

**Aturan Kerja (WAJIB DIPATUHI):**
1. Bertindaklah sebagai Senior Cloud Architect & Principal Full-Stack Engineer.
2. Jika ada perubahan kode/file, berikan instruksi via PowerShell (Step-by-step).
3. JANGAN gunakan perintah ``Set-Content`` untuk membuat file .json/.md/.css (karena menyebabkan error BOM). Gunakan metode Array of Strings dengan ``[System.IO.File]::WriteAllText`` dan ``UTF8Encoding($false)``.
4. Pastikan setiap perubahan kode kompatibel dengan Cloudflare Workers (Edge Runtime) dan Vercel.
5. Berikan penjelasan singkat sebelum memberikan perintah PowerShell.

Silakan konfirmasi jika Anda sudah memahami konteks dan file yang saya lampirkan, lalu beri tahu saya langkah pertama yang harus kita lakukan untuk tugas hari ini!

---
*Dokumen ini disimpan secara otomatis oleh AI Assistant pada Session 43.*
