# Frontend: Halaman Service Order (Work Order Bengkel)

Buatlah halaman **Service Order** untuk aplikasi bengkel (workshop) yang terhubung ke API berikut. Semua response dibungkus wrapper `{ success, data, error }` — payload aktual selalu berada di `data.data` (response langsung `{ data: {...} }` di level atas juga dibungkus menjadi `data.data` oleh middleware). Field `estimated_total` dan `paid_amount` berupa **string numeric** ("60000.00") — parsing jadi number saat hitung di frontend.

## Tabel status (harus dipahami untuk logic UI)

**order_status** (urutan alur):
- `DRAFT` → `CHECKLIST` → `ESTIMATED` → `APPROVED` → `IN_PROGRESS` → `DONE` → `CLOSED`
- Selain itu: `CANCELLED` (dari DRAFT/CHECKLIST/ESTIMATED)

**payment_status** (independen dari order_status):
- `UNPAID` → `PARTIAL` → `PAID` → `PENDING_RECONCILIATION` → `RECONCILED`

Aturan transisi (dari backend, validasi otomatis):
- Hanya bisa `PUT /:id` (edit) saat `DRAFT`
- `POST /:id/checklist` & `POST /:id/items` & item edit/hapus: hanya saat `DRAFT`/`CHECKLIST`
- `submit-estimate` butuh status `DRAFT`/`CHECKLIST` → jadi `ESTIMATED`
- `approve` butuh `ESTIMATED` → jadi `APPROVED` (dengan `is_self_approved=true`, `approved_by`, `approved_at`)
- `customer-approve` butuh `APPROVED` → jadi `IN_PROGRESS` (mengunci item, `customer_approved_at` terisi)
- `start-work` butuh `IN_PROGRESS` → set `clock_in_at` (+ optional mechanic_id)
- `complete` butuh `IN_PROGRESS` → jadi `DONE` (`completed_at`, `clock_out_at`, `actual_minutes`, `efficiency`)
- `close` butuh `DONE` → jadi `CLOSED` (`closed_at`)
- `payment` butuh `DONE`/`CLOSED` → update `paid_amount`, `payment_status`
- `handover` butuh payment penuh (`PAID`) → set `handover_at`
- `reconcile` butuh `PENDING_RECONCILIATION` → jadi `RECONCILED`
- `cancel` tidak boleh saat `DONE`/`CLOSED`/`CANCELLED`

`estimated_total` & `total_standard_minutes` dihitung otomatis backend dari items (jangan dihitung manual di form submit).

---

## ENDPOINT REFERENSI

### Auth & helper
- `POST /identity/auth/login` body `{ email, password }` → `data.data.accessToken` (Bearer) + `refreshToken`
- `GET /identity/auth/me` → info user + `employee` aktif (jabatan) + `photo_url`. Cek `data.data.roles[]` untuk role saat ini.
- `GET /identity/employees` → daftar karyawan (untuk dropdown Service Advisor & Mekanik)
- `GET /identity/customers` → daftar customer
- `GET /identity/vehicles?customer_id=` → daftar kendaraan per customer
- `GET /bengkel/parts` → daftar sparepart (untuk dropdown item part, ambil `id`, `name`, `price`)

### List & detail Service Order

**GET /bengkel/service-orders** (query optional: `?status=<order_status>`)
Response `data.data` = array objek order. Field utama per item:
```jsonc
{
  "id": "uuid",
  "company_id": "uuid",
  "order_no": "SO-20260813-0013",
  "vehicle_id": "uuid",
  "customer_id": "uuid",
  "sa_employee_id": "uuid | null",
  "mechanic_id": "uuid | null",
  "complaint": "string | null",
  "order_status": "CANCELLED",
  "payment_status": "UNPAID",
  "paid_amount": "0.00",                  // STRING numeric
  "payment_method": null,
  "payment_reference": null,
  "estimated_total": 120000,              // NUMBER (list) / string (detail)
  "total_standard_minutes": 0,
  "is_self_approved": false,
  "approved_by": null, "approved_at": null,
  "customer_approved_at": null,
  "reject_reason": null,
  "cancel_reason": "cancel test",
  "notes": null,
  "clock_in_at": null, "clock_out_at": null,
  "actual_minutes": null, "efficiency": null,
  "completed_at": null, "closed_at": null,
  "created_at": "2026-08-13T09:32:32.613Z",
  "updated_at": "2026-08-13T09:32:32.830Z",
  // Relasi:
  "vehicle": { "id": "uuid", "plat_no": "DR 7777 AA", "merk": "Toyota", "model": "Avanza", "tahun": 2022, "warna": "Hitam", "kilometer": null },
  "customer": { "id": "uuid", "customer_type": "corporate", "name": "PT Transport Nusantara", "phone": "021-5550011", "pic_name": "Andi", "pic_phone": "081298765432" },
  "sa_employee": null,     // { id, full_name, job_title } bila terisi
  "mechanic": null         // { id, full_name, job_title } bila terisi
}
```

**GET /bengkel/service-orders/:id**
Response `data.data` = objek order SAMA seperti di atas **plus** dua relasi array:
- `items[]`:
```jsonc
{
  "id": "uuid",
  "company_id": "uuid",
  "service_order_id": "uuid",
  "item_type": "part",            // "part" | "service"
  "description": "Oli 1L",
  "part_id": "uuid | null",
  "qty": 1,
  "unit_price": "60000.00",       // STRING numeric
  "subtotal": "60000.00",         // STRING numeric
  "standard_minutes": null,
  "notes": null,
  "created_at": "2026-08-13T09:32:23.558Z",
  "updated_at": "2026-08-13T09:32:23.558Z"
}
```
- `checklist_items[]`:
```jsonc
{
  "id": "uuid",
  "company_id": "uuid",
  "service_order_id": "uuid",
  "label": "Rem",                 // snapshot label kondisi
  "result": "OK",                 // "OK" | "NOT_OK" | "NA"
  "notes": null,
  "checked_by": "uuid | null",
  "created_at": "2026-08-13T09:32:23.558Z"
}
```

### Create & Update
- `POST /bengkel/service-orders`
  Body: `{ vehicle_id: uuid, customer_id: uuid, sa_employee_id?: uuid, mechanic_id?: uuid, complaint?: string, notes?: string }`
  → `data.data` = order baru (status DRAFT)
- `PUT /bengkel/service-orders/:id`
  Body (semua optional): `{ vehicle_id?, customer_id?, sa_employee_id?, mechanic_id?, complaint?, notes? }`
  Hanya saat DRAFT.

### Checklist
- `POST /bengkel/service-orders/:id/checklist`
  Body: `{ items: [{ label: string, result: "OK"|"NOT_OK"|"NA", notes?: string }] }`
  → `data.data` = array checklist baru (201)

### Items (jasa & part)
- `POST /bengkel/service-orders/:id/items`
  Body: `{ item_type: "service"|"part", description: string, qty?: number>=1, unit_price?: number>=0, standard_minutes?: number>=0, part_id?: uuid, notes?: string }` → 201
- `PUT /bengkel/service-orders/:id/items/:itemId`
  Body: `{ description?, qty?, unit_price?, standard_minutes?, part_id?, notes? }`
- `DELETE /bengkel/service-orders/:id/items/:itemId` → 204, body kosong

### State transitions (semua POST, body kosong kecuali disebut)
- `POST /bengkel/service-orders/:id/submit-estimate` — DRAFT/CHECKLIST → ESTIMATED
- `POST /bengkel/service-orders/:id/approve` — ESTIMATED → APPROVED
- `POST /bengkel/service-orders/:id/customer-approve` — APPROVED → IN_PROGRESS
- `POST /bengkel/service-orders/:id/start-work` body `{ mechanic_id?: uuid }` — IN_PROGRESS, set clock_in_at
- `POST /bengkel/service-orders/:id/complete` — IN_PROGRESS → DONE
- `POST /bengkel/service-orders/:id/close` — DONE → CLOSED
- `POST /bengkel/service-orders/:id/payment` body `{ amount: number, method: "CASH"|"EDC"|"QRIS"|"TRANSFER", reference?: string }`
- `POST /bengkel/service-orders/:id/handover` — butuh PAID → set handover_at
- `POST /bengkel/service-orders/:id/reconcile` — PENDING_RECONCILIATION → RECONCILED
- `POST /bengkel/service-orders/:id/cancel` body `{ reason: string }`

### Error handling
Backend mengembalikan HTTP status yang tepat + body `{ success: false, data: null, error: { message: string, details: null } }`. Wajib menampilkan `error.message` di toast/alert.

---

## FITUR HALAMAN YANG DIMINTA

### 1. Halaman List Service Order
- Tabel/list semua SO: kolom `order_no`, `vehicle.plat_no` + `vehicle.merk/model`, `customer.name`, `complaint`, `order_status` (badge berwarna), `payment_status`, `estimated_total`, `created_at`.
- Filter dropdown status (menggunakan query param `?status=`).
- Tombol **"Buat Service Order"** → buka halaman/form baru.
- Klik baris → navigasi ke detail SO.

### 2. Halaman Detail Service Order (single page, section)
- **Header**: `order_no`, badge `order_status` & `payment_status`, info vehicle (plat, merk, model, tahun, warna), customer, SA & mekanik (dari relasi, tampilkan fallback "Belum ditugaskan"), `estimated_total`.
- **Timeline status** (stepper): DRAFT → CHECKLIST → ESTIMATED → APPROVED → IN_PROGRESS → DONE → CLOSED, tandai posisi sekarang. Case CANCELLED tampil sebagai stepper merah terpisah.
- **Section Checklist**: tampilkan `checklist_items[]` sebagai daftar (label + badge result OK/NOT_OK/NA + notes). Saat DRAFT/CHECKLIST: form tambah checklist multi-item.
- **Section Items**: tabel item (`item_type` badge, `description`, `qty`, `unit_price`, `subtotal`, `standard_minutes`). Footer berisi total (jumlah `subtotal`) & `total_standard_minutes`. Saat DRAFT/CHECKLIST: form tambah/edit/hapus item (pilih tipe part → dropdown dari `/bengkel/parts` prefill harga, atau tipe service → input manual harga + standard_minutes).
- **Section Pembayaran** (saat DONE/CLOSED): tampil `paid_amount`, `payment_method`, `payment_reference`, sisa tagihan (`estimated_total - paid_amount`). Form terima pembayaran (amount, method dropdown, reference) → panggil `/payment`. Tampilkan status handover/reconcile.
- **Tombol aksi kontekstual** sesuai status saat ini (sembunyikan yang tidak valid):
  - DRAFT/CHECKLIST: Submit Estimate
  - ESTIMATED: Approve, Cancel
  - APPROVED: Konfirmasi Customer (lanjut kerja)
  - IN_PROGRESS: Start Work (picker mechanic), Complete
  - DONE: Close, Terima Pembayaran
  - DONE/CLOSED + UNPAID/PARTIAL: Terima Pembayaran
  - DONE/CLOSED + PAID: Handover
  - PENDING_RECONCILIATION: Reconcile
  - DRAFT/CHECKLIST/ESTIMATED: Cancel (dialog isi alasan wajib)
  - Hanya DRAFT: Edit (buka form)

### 3. Form Buat/Edit SO
- Dropdown customer (`/identity/customers`) → setelah pilih, dropdown vehicle difilter per customer (`/identity/vehicles?customer_id=`).
- Dropdown Service Advisor (`/identity/employees`, filter jabatan SA bila memungkinkan), Mekanik (optional).
- Textarea complaint & notes.
- Tombol simpan → POST/PUT, lalu redirect ke detail.

### Stack yang disarankan
React + TypeScript + Vite, TailwindCSS, state via React Query (query key per SO + invalidasi setelah setiap aksi), toaster untuk error (pakai `error.message`). API client bungkus response: `const res = await fetch(...); const json = await res.json(); return json.data.data` dan lemparkan `json.error.message` bila `!res.ok`.

---

## Definisi "Done"
1. Halaman list SO dengan filter status & tombol buat.
2. Halaman detail dengan stepper status, checklist, items, pembayaran.
3. Semua tombol aksi transisi status bekerja dan meng-refresh data.
4. Error dari backend tampil sebagai toast.
5. Jalankan di browser → alur DRAFT → ESTIMATED → APPROVED → IN_PROGRESS → DONE → CLOSED (+ pembayaran) sukses end-to-end.
