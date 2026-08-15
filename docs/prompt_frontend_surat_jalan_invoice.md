# Frontend: Surat Jalan & Invoice Customer

Buatlah 2 halaman untuk aplikasi bengkel: **Surat Jalan** dan **Invoice Customer**. Keduanya dibuat dari **Service Order** yang sudah selesai (status `CLOSED`).

Semua response dibungkus `{ success, data, error }` — payload di `data.data`. Saat `!res.ok`, tampilkan `error.message` sebagai toast.

## Alur bisnis
- Service Order selesai → **CLOSED** → bisa dibuat **Invoice Customer** (dengan PPN + diskon) dan **Surat Jalan** (serah terima kendaraan).
- Invoice: rincian item diambil dari Service Order (item jasa/part), lalu ditambah `discount`, `tax_percent` (PPN), dan backend menghitung `tax_amount` & `total`.
- Surat Jalan: berisi daftar part yang dikembalikan bersama kendaraan (snapshot dari SO).

---

## ENDPOINT REFERENSI (sudah diverifikasi)

### Invoice Customer — `/bengkel/invoices-customer`
**GET /bengkel/invoices-customer?status=ISSUED|CANCELLED** → `data.data` = array:
```jsonc
{
  "id": "ab73e50a-3f31-435a-bd07-539238f2f125",
  "company_id": "uuid",
  "invoice_no": "INV-20260813-0001",
  "service_order_id": "1fc92f3f-6fdd-481e-9442-e6015107a09d",
  "customer_id": "51dba137-...",
  "vehicle_id": "095d1b43-...",
  "subtotal": 270000,        // dari SO.estimated_total
  "discount": 0,
  "tax_percent": 11,         // PPN %
  "tax_amount": 29700,       // (subtotal - discount) * tax_percent/100
  "total": 299700,           // (subtotal - discount) + tax_amount
  "payment_status": "PAID",  // UNPAID | PARTIAL | PAID (sinkron dari SO)
  "status": "ISSUED",        // ISSUED | CANCELLED
  "issued_at": "2026-08-13T16:32:03.179Z",
  "cancelled_at": null,
  "notes": null,
  "created_by": "uuid",
  "created_at": "2026-08-13T09:32:03.178Z",
  "updated_at": "2026-08-13T09:32:12.048Z",
  "customer": { "id": "uuid", "customer_type": "corporate", "name": "PT Transport Nusantara",
                "phone": "021-5550011", "email": null, "address": null, "npwp": "01.234.567.8-901.000",
                "pic_name": "Andi", "pic_phone": "081298765432" },
  "vehicle": { "id": "uuid", "plat_no": "DR 7777 AA", "merk": "Toyota", "model": "Avanza", "tahun": 2022, "warna": "Hitam" },
  "service_order": { "id": "uuid", "order_no": "SO-20260813-0011", ... }
}
```
Catatan: field `items` di detail invoice adalah `null` — **rincian item tampilkan dari `service_order.items`** (relasi SO yang sudah ada).

- `POST /bengkel/invoices-customer` body:
  `{ service_order_id: uuid (wajib, SO harus CLOSED), discount?: number>=0, tax_percent?: number>=0 (PPN, misal 11), notes?: string }` → 201
- `POST /bengkel/invoices-customer/:id/cancel` → `data.data` = invoice status CANCELLED

Rumus (backend otomatis, tapi frontend tampilkan live pratinjau):
`subtotal = SO.estimated_total`, `tax_amount = (subtotal - discount) * tax_percent/100`, `total = subtotal - discount + tax_amount`.

### Surat Jalan — `/bengkel/surat-jalan`
**GET /bengkel/surat-jalan?status=RELEASED|CANCELLED** → `data.data` = array:
```jsonc
{
  "id": "23e1d6f4-1d43-4f52-a7db-f801bffba778",
  "company_id": "uuid",
  "sj_no": "SJ-20260813-0001",
  "service_order_id": "1fc92f3f-6fdd-481e-9442-e6015107a09d",
  "customer_id": "51dba137-...",
  "vehicle_id": "095d1b43-...",
  "items": [
    { "qty": 2, "unit": "pcs", "description": "Oli Mesin 5W-30 1L" }   // part dari SO
  ],
  "status": "RELEASED",       // RELEASED | CANCELLED
  "released_at": "2026-08-13T16:32:12.206Z",
  "notes": "Serah terima kendaraan",
  "created_by": "uuid",
  "created_at": "2026-08-13T09:32:12.206Z",
  "updated_at": "2026-08-13T09:32:12.206Z",
  "customer": { "id": "uuid", "name": "PT Transport Nusantara", "phone": "021-5550011", "pic_name": "Andi" },
  "vehicle": { "id": "uuid", "plat_no": "DR 7777 AA", "merk": "Toyota", "model": "Avanza", "tahun": 2022, "warna": "Hitam" }
}
```
- `POST /bengkel/surat-jalan` body: `{ service_order_id: uuid (wajib, SO harus CLOSED & lunas), notes?: string }` → 201
- `POST /bengkel/surat-jalan/:id/cancel` → `data.data` = SJ status CANCELLED

### Data pendukung
- **List SO yang bisa di-invoice/di-SJ**: GET `/bengkel/service-orders?status=CLOSED` → dropdown pilihan `service_order_id` (tampilkan `order_no` + plat + customer). Tandai yang sudah punya invoice/SJ agar tidak double.

### Error handling
HTTP status sesuai + `{ success:false, data:null, error:{ message, details:null } }`. Tampilkan `error.message` (misal "Order harus berstatus CLOSED", "Surat jalan tidak ditemukan", "Invoice tidak ditemukan").

---

## FITUR HALAMAN

### 1. Halaman Invoice Customer — `/bengkel/invoice-customer`
- **List**: GET `/bengkel/invoices-customer` → tabel: `invoice_no`, `customer.name`, `vehicle.plat_no`, `subtotal`, `tax_percent` + `tax_amount` (badge), `total`, `payment_status` (badge UNPAID/PARTIAL/PAID), `status` (badge ISSUED/CANCELLED), `issued_at`.
- **Filter status** (ISSUED / CANCELLED) via query param.
- **Detail** (klik baris): tampilan seperti invoice — header (invoice_no, customer, vehicle, tanggal), **tabel item dari `service_order.items`** (description, qty, unit_price, subtotal), lalu ringkasan:
  - Subtotal
  - Diskon (bila > 0)
  - PPN `tax_percent`% → `tax_amount`
  - **Total** (tebal)
  - Info SO asal (`service_order.order_no`) & payment_status.
- **Tombol "Buat Invoice"** → modal form:
  - Dropdown SO CLOSED (GET `/bengkel/service-orders?status=CLOSED`), tampilkan order_no + customer + plat + estimated_total.
  - Input **diskon** (rupiah, ≥0).
  - Input **tax_percent / PPN** (%, ≥0) — **pratinjau live**: subtotal → diskon → PPN → total dihitung otomatis pakai rumus di atas.
  - Textarea notes.
  - Submit → POST, redirect ke detail.
- **Tombol Cancel** (hanya untuk status ISSUED) → dialog konfirmasi → POST `/:id/cancel`.

### 2. Halaman Surat Jalan — `/bengkel/surat-jalan`
- **List**: GET `/bengkel/surat-jalan` → tabel: `sj_no`, `customer.name`, `vehicle.plat_no`, jumlah item, `status` (badge RELEASED/CANCELLED), `released_at`.
- **Filter status** (RELEASED / CANCELLED).
- **Detail**: header (sj_no, customer, vehicle, notes, tanggal), tabel `items[]` (qty, unit, description).
- **Tombol "Buat Surat Jalan"** → modal:
  - Dropdown SO CLOSED (yang belum punya SJ), tampilkan order_no + customer + plat.
  - Pratinjau daftar part yang akan dicantumkan (dari SO items tipe part).
  - Textarea notes.
  - Submit → POST → redirect detail.
- **Tombol Cancel** (status RELEASED) → konfirmasi → POST `/:id/cancel`.

---

## Stack yang disarankan
React + TypeScript + Vite, TailwindCSS, React Query (key `['invoices-customer']`, `['surat-jalan']`, invalidate setelah mutasi), toaster. API client: `const json = await res.json(); if (!res.ok) throw new Error(json.error.message); return json.data.data`.

---

## Definisi "Done"
1. Halaman Invoice Customer: list + filter + detail (tampilkan item dari `service_order.items`) + buat dengan diskon/PPN & pratinjau live + cancel.
2. Halaman Surat Jalan: list + filter + detail + buat dari SO CLOSED + cancel.
3. PPN (`tax_percent`) & diskon terhitung benar dan tampil sebagai baris terpisah di invoice.
4. Cegah invoice/SJ ganda untuk SO yang sama.
5. Error backend tampil sebagai toast.