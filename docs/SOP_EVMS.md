# MANUAL PROSEDUR OPERASIONAL (SOP)
## SISTEM MANAJEMEN EARNED VALUE (EVMS) & PENGENDALIAN PROYEK
### Pemenuhan Standar NDIA / ANSI-EIA-748 (Format 1-5)

---

## 1. STRUKTUR UTAMA DAN MATRIKS KOMPARASI FORMAT 1-5

Berikut adalah matriks klasifikasi dan peruntukan pelaporan kepatuhan sesuai dengan **ANSI-EIA-748** untuk mengorganisasi kriteria utama pelaporan kinerja proyek:

| Format Pelaporan | Nama Laporan | Tujuan Utama | Matriks Fokus Data | Kriteria Kepatuhan NDIA |
| :--- | :--- | :--- | :--- | :--- |
| **Format 1** | *WBS (Work Breakdown Structure)* | Mengukur kinerja berdasarkan struktur produk/kerja. | BCWS, BCWP, ACWP, SV, CV, BAC, EAC, Variance | Wajib memetakan elemen kontrol hingga level terendah yang disetujui. |
| **Format 2** | *OBS (Organizational Breakdown Structure)* | Mengukur kinerja berdasarkan penanggung jawab/organisasi. | BCWS, BCWP, ACWP, Anggaran, Estimasi Akhir | Memastikan akuntabilitas fungsional dan manajer lini. |
| **Format 3** | *Baseline Timed-Phased Data* | Melacak perubahan baseline perencanaan dari waktu ke waktu. | Distribusi BCWS per bulan (Historis + Proyeksi), PMB | Wajib rekonsiliasi total alokasi anggaran dengan BAC. |
| **Format 4** | *Staffing Forecasts* | Proyeksi kebutuhan sumber daya manusia (SDM). | Man-hours / FTE per bulan (Historis + Proyeksi) | Konsistensi antara estimasi tenaga kerja dengan EAC pada Format 1. |
| **Format 5** | *Explanatory Narrative* | Narasi penjelasan varians dan tindakan korektif. | Analisis Akar Masalah (RCA), Dampak Logistik/Jadwal | **Wajib jika melebihi batas toleransi (Guardrail).** |

---

## 2. ATURAN PEMBATAS KINERJA (SPI/CPI GUARDRAIL) & KELENGKAPAN ACWP

### 2.1 PMI Early-Stage Rule & Guardrail Formula
Pada masa awal proyek (kumulatif **BCWS < 15% dari total BAC**), nilai SPI dan CPI yang terlampau ekstrem sering kali merupakan distorsi administratif, bukan performa riil.
* **Batas Toleransi Efektif:** 0.85 <= SPI/CPI <= 1.15
* **Intervensi Sistem:** Jika nilai meroket di luar batas (>1.15 atau <0.85) saat progres masih di bawah 15%, status varians secara otomatis ditandai sebagai **"SPI/CPI Guardrail Triggered - Review Required"** dan membekukan kalkulasi EAC otomatis.

### 2.2 Aturan Kelengkapan Biaya Aktual (ACWP Completeness)
Laporan kinerja dinyatakan **cacat (Non-Compliant)** apabila terdapat pengakuan *Earned Value* (BCWP) tanpa pencatatan biaya aktual yang setara.
1. **Accrual Mandatori:** Wajib menggunakan *Estimated Actuals* (Accrued ACWP).
2. **Lag Maksimum:** Keterlambatan input ACWP tidak boleh melebihi **5 hari kerja** setelah penutupan bulan berjalan.

---

## 3. MEKANISME WATERMARK OTOMATIS STATUS DATA

* **`DRAFT`**: Data diinput namun belum melalui rekonsiliasi akhir bulan.
* **`UNVERIFIED_COST_DATA`**: Periode ditutup, BCWP dikunci, namun ACWP dari ERP/Akuntansi belum sepenuhnya masuk.
* **`APPROVED`**: Laporan tervalidasi silang (Format 1-4 sinkron), Format 5 terisi, disetujui PM & Lead Planner.

---

## 4. LOG PERUBAHAN BASELINE HIBRIDA (HYBRID BASELINE CHANGE LOG)

Setiap perubahan PMB wajib didokumentasikan secara hibrida:
1. **Auto-Diff**: Sistem melacak selisih nominal, distribusi waktu, dan WBS node.
2. **Document Linking**: Wajib mengunggah nomor SK/Adendum Kontrak resmi.

---

## 5. PENEGAKAN NARASI WAJIB (MANDATORY NARRATIVE ENFORCEMENT)

Sistem memblokir ekspor laporan jika terjadi varians:
* **Kriteria Pemicu Blokir:** SV atau CV kumulatif melanggar batas toleransi, atau pergeseran mendadak > 10% di bulan berjalan.
* **Struktur Narasi:** Wajib memuat *Root Cause Analysis*, Dampak Proyeksi, dan *Corrective Action Plan*.

---

## 6. PEMBEKUAN REKAMAN DATA (IMMUTABLE SNAPSHOT FREEZE)

Pada hari kerja ke-7 setelah akhir bulan, data dikonversi menjadi format biner terenkripsi (Immutable).
* Tidak ada pengguna (termasuk Admin) yang dapat mengubah angka historis setelah status *Freeze* aktif.

---

## 7. CHECKLIST KEPATUHAN & RISIKO IMPLEMENTASI

### 7.1 Daftar Periksa Kepatuhan Audit NDIA (Internal Checklist)
- [ ] Apakah total nilai BAC pada Format 1 sama dengan total alokasi budget pada Format 3?
- [ ] Apakah seluruh varians yang melebihi batas +/-5% telah memiliki narasi RCA yang valid di Format 5?
- [ ] Apakah log perubahan baseline memiliki dokumen legalitas (SK/Adendum) yang tertaut?

### 7.2 Peringatan Risiko Prosedural
> **RISIKO PROSEDURAL UTAMA:** Penundaan klaim biaya aktual (ACWP Lag) dari subkontraktor dapat memicu varians biaya positif palsu (Favorable Cost Variance) yang menyesatkan manajemen.
