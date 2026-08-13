# SIGMA — Sistem Informasi Grup Multi Usaha
## Rangkuman Lengkap Project (Prompt Reference)

---

## 1. KONTEKS BISNIS

Holding company milik mantan Gubernur NTB dengan beberapa anak perusahaan lintas industri: **bengkel otomotif, pertambangan, air minum**, dan kemungkinan unit bisnis lain di masa depan.

**Tujuan sistem:** membangun satu platform terpadu untuk operasional, keuangan, dan SDM seluruh anak perusahaan, dengan dashboard konsolidasi untuk pimpinan holding.

**Fase pengembangan:**
- **Fase 1 (saat ini):** fokus modul Bengkel — sudah selesai mockup, ERD, flowchart, dan sudah di-deploy live.
- **Fase 2 (rencana):** ekspansi ke Tambang dan Air Minum, memakai arsitektur modular yang sudah disiapkan sejak awal (`company_type`, `applicable_company_types`).

**Status saat ini:** Mockup, flowchart, dan frontend sudah dibangun dan di-deploy.
- Website demo aplikasi: https://fe-erp-two.vercel.app/app
- Website portfolio pribadi: https://fe-jamaludinsalam.vercel.app/

**Tech stack:** Next.js + Material UI v5 (frontend), Bun + Elysia.js atau Go + Echo (kandidat backend, masih dievaluasi), MinIO (object storage), PostgreSQL (database).

---

## 2. STRUKTUR ROLE (FINAL)

| Role | Deskripsi Singkat |
|---|---|
| `pimpinan` | Pimpinan Holding — lihat cashflow/profit SEMUA anak perusahaan |
| `pimpinan_anak_perusahaan` | Pimpinan satu anak perusahaan — lihat performa unit-nya |
| `service_advisor` | Gabungan peran "admin bengkel" + "supervisor" — intake, checklist, estimasi, cross-approval, clock in/out, invoice, TERIMA PEMBAYARAN langsung dari customer |
| `mekanik` | Eksekusi pekerjaan servis, checklist, lihat efficiency score sendiri |
| `finance` / `kasir` | Rekonsiliasi kas harian, eksekusi transfer ke supplier, payroll |
| `packman` | Kelola stok part, buat Purchase Request, kelola data & harga supplier |
| `hrd_staff` | Data karyawan, absensi, slip gaji, penilaian kinerja (data sensitif, terpisah dari operasional) |
| `superadmin` | User management, master data, manajemen anak perusahaan |

**Keputusan desain penting:**
- SA dan Supervisor **digabung jadi satu role** (`service_advisor`) berdasarkan observasi lapangan (studi kasus B-Quick) — SA yang terima pembayaran langsung, bukan kasir terpisah.
- **Cross-approval TIDAK wajib** — self-approval diperbolehkan (kalau cuma 1 SA jaga), tapi sistem menandai `is_self_approved = true` untuk audit trail.
- **Segregation of duties di keuangan:** pimpinan/pimpinan unit **approve** pembelian, tapi **finance yang eksekusi transfer** — bukan orang yang sama.

---

## 3. KEPUTUSAN DESAIN DATABASE PENTING

1. **`vehicles`:** identifier utama pakai auto-increment ID internal, BUKAN plat nomor (plat bisa berubah). Field `nomor_rangka` (VIN, unique) sebagai identifier permanen kendaraan.

2. **`customers`:** SATU tabel dengan kolom `customer_type` ('individual'/'corporate'), bukan tabel terpisah. Field tambahan untuk corporate: `npwp`, `pic_name`, `pic_phone` (nullable).

3. **Purchasing approval berjenjang:** threshold nominal menentukan level approval (pimpinan unit untuk nominal kecil, eskalasi ke pimpinan holding untuk nominal besar). Tabel `approvals` generik untuk audit trail semua jenis approval.

4. **Sistem poin kinerja mekanik:**
   - Setiap job (servis/ganti part) di tabel `job_standards` punya `standard_minutes`.
   - 1 Work Order bisa punya banyak item (`service_order_items`), di-total jadi `total_standard_minutes`.
   - Service Advisor "clock in" saat mekanik mulai pegang kendaraan, "clock out" saat selesai → `actual_minutes`.
   - Efficiency dihitung sebagai **ratio**: `total_standard_minutes / actual_minutes` (bukan selisih menit mentah), supaya fair dibandingkan across Work Order dengan skala beda-beda.

5. **Payment reconciliation:** SA terima pembayaran langsung (cash/EDC/QRIS) → status `pending_reconciliation` → Finance rekonsiliasi akhir hari (cocokkan sistem vs fisik) → status `reconciled`.

6. **Arsitektur multi-company_type:** tabel `modules` dengan `applicable_company_types` (array), supaya nambah anak perusahaan baru cuma nambah data, bukan bongkar kode. Menu ditandai:
   - **CORE** — reusable semua company_type (Cash Flow, SDM, Purchasing, dll)
   - **BENGKEL** — spesifik modul bengkel (Service Order, Checklist, dll)
   - **REUSABLE** — struktur sama, field beda per company_type (Stok Part)

7. **Supplier:** tabel `suppliers` (master data) + `supplier_price_lists` (katalog harga per part per supplier) + `supplier_price_history` (histori perubahan harga), karena tim rutin update harga manual dari supplier via telepon/WA.

**Entity utama (ERD sudah dibuat dalam format draw.io XML):**
`companies`, `users`, `customers`, `vehicles`, `service_orders`, `checklist_items`, `job_standards`, `service_order_items`, `parts`, `stock_movements`, `invoices_customer`, `suppliers`, `supplier_price_lists`, `supplier_price_history`, `invoices_supplier`, `purchase_requests`, `approvals`, `surat_jalan`, `reminders`, `employees`, `attendance`, `payroll`, `performance_reviews`, `cashflow_transactions`, `modules`, `module_role_permissions`

---

## 4. ALUR BISNIS UTAMA

### 4.1 Alur Work Order (Service Order End-to-End)

```
CUSTOMER → SERVICE ADVISOR → MEKANIK → SUPERVISOR(SA) → FINANCE

1. Kendaraan tiba, diserahkan ke SA
2. SA tanya STNK & keluhan, buat Service Order (intake)
3. Mekanik: checklist kondisi kendaraan
4. Mekanik: input item pekerjaan + estimasi biaya (per servis/part)
   → Supervisor(SA) review: setuju estimasi?
   → Tidak: revisi. Ya: lanjut
5. SA sampaikan estimasi ke customer
   → Customer setuju? Tidak: batalkan/catat alasan tolak (END)
   → Ya: lanjut
6. SA/Supervisor CLOCK IN (mekanik mulai pegang kendaraan)
7. Mekanik kerjakan perbaikan (part diambil dari stok → stock_movements OUT)
8. Mekanik lapor selesai
9. SA/Supervisor CLOCK OUT (hitung actual_minutes, variance, point score)
10. SA buat Invoice Customer
11. SA terima pembayaran (cash/EDC/QRIS), cetak invoice
    → paralel: Finance lakukan rekonsiliasi kas harian
12. Surat jalan, serahkan kendaraan (END)
```

### 4.2 Alur Purchasing (Purchase Request)

```
PACKMAN → ADMIN/SUPERVISOR → FINANCE → PIMPINAN ANAK PERUSAHAAN → PIMPINAN HOLDING → SUPPLIER

1. Packman deteksi stok menipis/ada permintaan khusus
2. Review & pilih supplier, buat Purchase Request (PR)
3. Finance: cek anggaran, buat draft Invoice Supplier
4. Cek nominal > threshold?
   → Tidak: Review & approve oleh Pimpinan Anak Perusahaan (nominal kecil)
   → Ya: eskalasi ke Pimpinan Holding (nominal besar)
5. Disetujui?
   → Tidak: PR ditolak, notifikasi ke Packman (END/revisi)
   → Ya: lanjut
6. Finance eksekusi TRANSFER pembayaran ke supplier, upload bukti transfer
7. Finance catat cashflow_transactions (OUT), update status invoice_supplier = paid
8. Supplier kirim barang ke bengkel
9. Packman terima barang, cocokkan dengan PR, stock_movements IN, update stock_qty
10. Invoice Supplier COMPLETED (paid + received) — END
```

---

## 5. STRUKTUR MENU SIDEBAR (LENGKAP)

### UTAMA (Dashboard)
- Dashboard Holding — role: `pimpinan`
- Dashboard Unit — role: `pimpinan_anak_perusahaan`
- Dashboard Operasional — role: `service_advisor`
- Dashboard Tugas — role: `mekanik`
- Dashboard Keuangan — role: `finance`
- Dashboard Stok — role: `packman`
- Dashboard SDM — role: `hrd_staff`
- Dashboard Sistem — role: `superadmin`

### Operasional Bengkel (khusus company_type = bengkel)
- Service Order, Checklist Kendaraan, Estimasi Biaya, Approval Estimasi, Clock In/Out, Invoice Pelanggan, Surat Jalan

### Stok & Pembelian
- Stok Part, Purchase Request, Approval Pembelian, Invoice Supplier, Daftar Supplier, Daftar Harga Supplier

### Pelanggan
- Data Pelanggan, Reminder (dengan fitur WA blast otomatis + countdown "kirim dalam")

### Keuangan
- Cash Flow, Rekonsiliasi Kas Harian, Transfer Pembayaran

### SDM
- Data Karyawan, Absensi (rekap HRD + self check-in per user), Slip Gaji, Penilaian Kinerja

### Laporan
- Laporan Cashflow per Unit, Laporan Performa Mekanik

### Pengaturan
- Manajemen User & Role, Master Data, Manajemen Anak Perusahaan

**Struktur URL Next.js:** setiap menu punya route jelas (contoh: `/service-order`, `/service-order/[id]/checklist`, `/dashboard/holding`, dll) — sudah disusun lengkap dengan struktur folder App Router.

---

## 6. DAFTAR HALAMAN YANG SUDAH DI-MOCKUP (21 layar)

1. Dashboard Pimpinan Holding
2. Dashboard Pimpinan Anak Perusahaan
3. Service Order — Kendaraan Masuk Baru (Intake)
4. Checklist Kendaraan
5. Estimasi Biaya Perbaikan
6. Approval Estimasi (internal SA)
7. Invoice Customer
8. Status Work Order (Timeline end-to-end dengan riwayat aktivitas)
9. Stok Part
10. Purchase Request (list)
11. Approval Pembelian
12. Invoice Supplier
13. Daftar Supplier
14. Data Pelanggan
15. Reminder
16. Cash Flow
17. Rekonsiliasi Kas Harian
18. Transfer Pembayaran
19. Data Karyawan
20. Absensi (rekap HRD + self check-in)
21. Slip Gaji

**Pola desain konsisten yang dipakai di semua layar:**
- Breadcrumb navigation di header
- Layout form kiri (2fr) + panel aksi/status kanan (1fr) untuk halaman input/detail
- Layout card ringkasan + tabel dengan search/filter untuk halaman list
- Badge status berwarna konsisten (hijau=OK/lunas, kuning=perlu perhatian, merah=kritis/masalah)
- Panel "riwayat/audit trail" di banyak halaman approval untuk akuntabilitas

---

## 7. RENCANA INFRASTRUKTUR — DATA CENTER

- Self-hosted data center untuk mendukung 1-10 anak perusahaan (multi-tenant).
- Alasan self-hosted: kepatuhan regulasi (data sovereignty, terutama untuk project terkait pemerintah NTB), kontrol biaya jangka panjang, kontrol keamanan data sensitif.
- Estimasi budget: Rp 900.000.000, breakdown mencakup server (N+1 redundancy), storage, networking, power & cooling, rack, software, keamanan, instalasi, training, kontingensi.
- CI/CD self-hosted: GitHub Actions self-hosted runners, Harbor registry, K3s/Docker Compose, MinIO untuk clustered storage.

---

## 8. ROLE JAMAL DI PROJECT INI

Jamal (pemilik project ini) sedang diproyeksikan menjadi **Head of Technology & Digital Transformation** di holding ini. Sudah menyiapkan:
- Job description lengkap (tanggung jawab, kewenangan, KPI)
- Proposal kompensasi: gaji pokok (kisaran Rp 20-30 juta/bulan untuk tahap awal, mengacu skala perusahaan tradisional non-tech) + skema bonus berbasis milestone + opsi profit sharing yang didiskusikan setelah evaluasi 12 bulan.

---

## LANJUTKAN DARI SINI

*(Tulis kebutuhan spesifik Anda di bawah — misal: lanjut development backend, tambah modul baru, revisi mockup tertentu, dll.)*
