# Frontend: Dashboard Workshop (Role-Based)

Buatlah halaman **Dashboard** untuk aplikasi bengkel yang menampilkan ringkasan operasional harian. Dashboard **tidak punya endpoint khusus di backend** — semua data dikomposisi dari endpoint existing. Tampilan dashboard bergantung pada **role user** (dari `/identity/auth/me`).

Semua response dibungkus `{ success, data, error }` — payload di `data.data`. Saat `!res.ok`, tampilkan `error.message` sebagai toast. Halaman ini read-only (tidak ada mutasi), semua data via GET.

## Role → Jenis Dashboard (dari `/identity/auth/me` → `roles[]` + `scope`)
| Role | Scope | Dashboard |
|------|-------|-----------|
| superadmin | holding | Holding (ringkasan semua unit/company) |
| pimpinan_holding | holding | Holding (ringkasan semua unit/company) |
| pimpinan_anak_perusahaan | company | Unit (perusahaan bengkel) |
| service_advisor_supervisor / mekanik_supervisor | unit | Unit / Operasional |
| service_advisor | own | Operasional (antrean servis) |
| mekanik | own | Tugas (job aktif) |
| packman | own | Stok |
| finance | own | Keuangan |
| hrd_staff | own | SDM |

Perilaku: aplikasi menentukan dashboard mana yang dirender dari role/scope user. Bila user punya banyak role, tampilkan sesuai role ber-level tertinggi.

---

## DATA SUMBER (semua endpoint existing, sudah diverifikasi)

**Service Order** — `GET /bengkel/service-orders?status=<order_status>`
`order_status` = `DRAFT | CHECKLIST | ESTIMATED | APPROVED | IN_PROGRESS | DONE | CLOSED | CANCELLED`. Field penting: `order_no`, `vehicle.plat_no`, `customer.name`, `order_status`, `payment_status`, `estimated_total`, `created_at`, `sa_employee`, `mechanic`.

**Stock Part** — `GET /bengkel/stock-parts?search=&low_stock=true`
Field: `name`, `part_no`, `stock_qty`, `min_stock`, `selling_price`, `location`, `category`. Gunakan `?low_stock=true` untuk daftar stok menipis.

**Invoice Customer** — `GET /bengkel/invoices-customer?status=ISSUED|CANCELLED`
Field: `invoice_no`, `customer.name`, `total`, `payment_status` (UNPAID/PARTIAL/PAID), `issued_at`, `tax_amount`.

**Employee** — `GET /identity/employees` (guard: role bengkel)
Field: `full_name`, `job_title`, `job_position.department`, `is_active`, `photo_url`.

**Purchase Request** — `GET /purchasing/purchase-requests?status=` (packman/pimpinan)
Status: `DRAFT | SUBMITTED | APPROVED | REJECTED | CONVERTED`. Field: `pr_no`, `status`, `estimated_total`.

**Purchase Order** — `GET /purchasing/purchase-orders?status=`
Status: `DRAFT | SENT | PARTIALLY_RECEIVED | RECEIVED | CANCELLED`.

**Job Standard** — `GET /bengkel/job-standards` (untuk statistik katalog, optional).

---

## FITUR PER DASHBOARD

### 1. Dashboard Operasional (service_advisor) — `/dashboard/operational`
- **Stat cards** (hitung dari data yang sudah di-fetch): SO aktif hari ini (status IN_PROGRESS), antrean menunggu approval (ESTIMATED), SO selesai bulan ini (CLOSED), total estimasi nilai.
- **Tabel "Antrean Servis"**: SO dengan status `ESTIMATED` & `APPROVED` — kolom order_no, plat, customer, estimasi total, sudah berapa lama menunggu (age).
- **List "Sedang Dikerjakan"**: SO `IN_PROGRESS` — mechanic, durasi (clock_in_at vs sekarang), progres.
- **Ringkasan pembayaran**: invoice `PAID` vs `UNPAID` (dari `/invoices-customer`).

### 2. Dashboard Tugas (mekanik) — `/dashboard/tasks`
- **Stat**: job yang ditugaskan ke saya (filter `mechanic` dari SO `IN_PROGRESS`/`APPROVED`), job selesai hari ini.
- **List "Job Saya"**: SO `IN_PROGRESS` di mana `mechanic.id` = user terkait — order_no, plat, items (qty/desc), clock_in_at, durasi pengerjaan, estimasi vs aktual.
- **List "Menunggu"**: SO `APPROVED` (belum mulai) yang ditugaskan.
- Tampilkan peringatan bila `actual_minutes` melebihi total `standard_minutes`.

### 3. Dashboard Stok (packman) — `/dashboard/stock`
- **Stat cards**: total part aktif, jumlah part low-stock (badge merah), nilai persediaan (sum `stock_qty * purchase_price`), part out-of-stock (`stock_qty = 0`).
- **Tabel "Stok Menipis"**: `GET /bengkel/stock-parts?low_stock=true` — name, part_no, stock_qty vs min_stock (progress bar), lokasi, selling_price.
- **Tabel "Part Habis"**: stock_qty = 0.
- **Alur pembelian aktif**: PR `SUBMITTED`/`APPROVED` dan PO `SENT` — status terbaru.

### 4. Dashboard Keuangan (finance) — `/dashboard/finance`
- **Stat cards**: total invoice bulan ini (sum `total` dari `/invoices-customer`), total `tax_amount` (PPN), tagihan belum bayar (UNPAID/PARTIAL), total paid.
- **Tabel invoice terbaru**: invoice_no, customer, total, payment_status, issued_at.
- **Breakdown PPN** & diskon dari invoice yang sudah ISSUED.

### 5. Dashboard SDM (hrd_staff) — `/dashboard/hrm` (opsional)
- Stat karyawan aktif, jumlah per department (dari `employee.job_position.department`).

### 6. Dashboard Holding / Unit (superadmin, pimpinan_holding, pimpinan_anak_perusahaan) — `/dashboard/holding` & `/dashboard/company`
- **Stat cards**: total SO bulan ini, total invoice (sum total), total part low-stock, total karyawan.
- **Ringkasan per company**: bila scope holding, tampilkan per-unit bila endpoint company tersedia (GET `/organization/companies`); untuk pimpinan unit, tampilkan ringkasan bengkelnya.
- Tabel SO terbaru & invoice terbaru.

---

## PEDOMAN UMUM UI
- **Stat cards** dengan ikon + label + nilai + delta/highlight (misal low-stock merah).
- **Beban data ringan**: fetch sekali per komponen (React Query `staleTime`), jangan polling agresif. Dashboard operasional boleh `refetchInterval` 60s.
- **Filter tanggal** sederhana (hari ini / 7 hari / bulan ini) di client pada data yang sudah di-fetch.
- Format Rupiah (Intl.NumberFormat id-ID) untuk semua nilai uang; `estimated_total`/`total` bisa number/string → `Number()` dulu.
- Empty state yang jelas ("Tidak ada SO aktif hari ini").
- Loading skeleton per section, error toast per section (jangan gagal total karena satu fetch error).

## Stack yang disarankan
Next.js + TypeScript, shadcn/ui, TailwindCSS, toaster. API client: `const json = await res.json(); if (!res.ok) throw new Error(json.error.message); return json.data.data`. Library chart optional (recharts) untuk mini bar/ringkasan.

---

## Definisi "Done"
1. Satu route `/dashboard` yang merender dashboard sesuai role/scope user dari `/identity/auth/me`.
2. Minimal 5 dashboard (Operasional, Tugas, Stok, Keuangan, Holding/Unit) masing-masing dengan stat cards + tabel ringkasan dari endpoint existing.
3. Nilai uang terformat Rupiah, low-stock & status pakai badge warna.
4. Loading skeleton + empty state per section; error per section sebagai toast/tidak menggagalkan halaman.
5. Tanpa backend baru — hanya komposisi endpoint GET yang sudah ada.