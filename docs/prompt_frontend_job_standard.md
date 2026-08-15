# Frontend: Katalog Jasa (Job Standard) + Dropdown Search saat Tambah Item di Service Order

Buatlah:
1. Halaman **Katalog Jasa (Job Standard)** untuk CRUD katalog jasa/part standar.
2. Integrasi di halaman Service Order: saat menambah item jasa/part, gunakan **dropdown dengan fitur search** yang mengambil data dari katalog ini.

Semua response dibungkus `{ success, data, error }` — payload di `data.data`. Saat `!res.ok`, tampilkan `error.message` sebagai toast.

## Apa itu Job Standard?
Katalog berisi jasa & part standar yang sering dipakai bengkel, lengkap dengan **estimasi waktu pengerjaan** (`standard_minutes`) dan **harga** (`unit_price`). Saat Service Advisor menambah item ke Service Order, ia memilih dari katalog ini sehingga estimasi biaya & total waktu otomatis terisi — tidak mengetik manual.

---

## ENDPOINT REFERENSI (sudah diverifikasi)

### CRUD Job Standard — `/bengkel/job-standards`
**GET /bengkel/job-standards?category=service|part** → `data.data` = array:
```jsonc
{
  "id": "9c963749-62c7-4443-8d7e-32f0fe9312b6",
  "company_id": "392862cc-b728-4893-9f3c-8a0f95f1d997",
  "code": "JS-GANTI-OLI",
  "name": "Ganti Oli Mesin",
  "category": "service",        // "service" | "part"
  "standard_minutes": 30,       // ESTIMASI WAKTU PENGERJAAN (menit)
  "unit_price": "150000.00",    // STRING numeric
  "is_active": true,
  "created_at": "2026-08-13T08:42:26.480Z",
  "updated_at": "2026-08-13T08:42:26.480Z"
}
```
Query optional: `category` = `service` | `part` (filter client boleh memakai ini atau filter lokal).

- `POST /bengkel/job-standards` body:
  `{ code: string(min 1), name: string(min 2), category: "service"|"part", standard_minutes: int(min 1) — WAJIB, unit_price?: number(>=0) }` → 201
- `PUT /bengkel/job-standards/:id` body (semua optional): `{ code?, name?, category?, standard_minutes?(int>=1), unit_price?, is_active? }`
- `DELETE /bengkel/job-standards/:id` → 204

Guard backend: baca = semua role bengkel (`BENGKEL_ROLES`); **create/update/delete hanya `UNIT_SUPERVISOR_ROLES`** (supervisor SA/mekanik, pimpinan) — tombol aksi harus disembunyikan untuk role lain.

### Service Order items (untuk integrasi dropdown)
- `POST /bengkel/service-orders/:id/items` body:
  `{ item_type: "service"|"part", description: string(min 1), qty?: number>=1, unit_price?: number>=0, standard_minutes?: number>=0, part_id?: uuid, notes?: string }` → 201
- `PUT /bengkel/service-orders/:id/items/:itemId` body: `{ description?, qty?, unit_price?, standard_minutes?, part_id?, notes? }`
- `DELETE /bengkel/service-orders/:id/items/:itemId` → 204

Catatan: backend **tidak punya endpoint "pilih job standard by id"** — frontend mengambil katalog via GET job-standards, lalu memetakan nilai terpilih ke body items (`description`, `unit_price`, `standard_minutes` diisi dari katalog; `part_id` diisi bila kategori part dan ada part terkait).

### Part (untuk item tipe part)
- GET `/bengkel/stock-parts?search=` — daftar sparepart (field: `id`, `part_no`, `name`, `selling_price`, `stock_qty`, `unit`). Search di server via query `search`.

### Error handling
HTTP status sesuai + `{ success:false, data:null, error:{ message, details:null } }`. Tampilkan `error.message` (misal "Job standard not found", "Forbidden").

---

## FITUR HALAMAN

### 1. Halaman Katalog Jasa — `/bengkel/job-standard`
- **List**: GET `/bengkel/job-standards` → tabel: `code`, `name`, `category` (badge "Jasa"/"Part"), `standard_minutes` (tampilkan "30 mnt" — format menit, misal 90 → "1 j 30 mnt"), `unit_price` (format Rupiah), `is_active`.
- **Search field** + **tab/filter kategori** (Semua / Jasa / Part) → gunakan query `?category=` atau filter lokal.
- **Detail** (klik baris): GET `/bengkel/job-standards/:id` — info lengkap.
- **Tombol aksi** (hanya jika role punya akses create — `UNIT_SUPERVISOR_ROLES`): Tambah, Edit, Hapus. Untuk role lain tampilkan read-only.
- **Form Create/Edit**:
  - `code` (wajib, contoh: JS-GANTI-OLI), `name` (wajib), `category` (radio Jasa/Part wajib), `standard_minutes` (wajib, number input, min 1 — label "Estimasi Waktu Pengerjaan (menit)"), `unit_price` (rupiah, optional).
  - Tampilkan pratinjau durasi ("1 j 30 mnt") live saat mengisi menit.
  - Saat edit: checkbox is_active.

### 2. Integrasi di Service Order — Dropdown Search Saat Tambah Item
Di halaman detail Service Order, bagian tambah item jasa/part:

- Pilih **tipe item** (radio/toggle): **Jasa** atau **Part**.
- Saat tipe = **Jasa**:
  - Field utama = **combobox/searchable dropdown** berisi GET `/bengkel/job-standards?category=service`.
  - Fitur **search**: ketik untuk filter by `name` / `code` (dari data yang sudah di-fetch; jika jumlah besar, tambahkan debounce + opsi fetch ulang dengan filter).
  - Saat memilih item: **auto-fill** `description` (dari `name`), `unit_price` (dari `unit_price`), `standard_minutes` (dari `standard_minutes`) ke form. User tetap bisa menyesuaikan qty/harga/menit.
  - Tampilkan estimasi durasi pada setiap opsi dropdown (misal "Ganti Oli Mesin · 30 mnt · Rp 150.000").
- Saat tipe = **Part**:
  - Field utama = **combobox/searchable dropdown** berisi GET `/bengkel/stock-parts?search=<query>` (server-side search, debounce ~300ms).
  - Tampilkan `name` + `part_no` + `selling_price` + stok (`stock_qty`), tandai yang stok menipis.
  - Saat memilih: auto-fill `description` (name), `unit_price` (selling_price), `part_id` (id).
- Body yang dikirim: `{ item_type, description, qty, unit_price, standard_minutes, part_id?, notes? }` sesuai endpoint di atas.
- Tambahkan opsi **"Input Manual"** (fallback) jika user ingin mengisi tanpa memilih dari katalog — sehingga dropdown tidak memaksa.

### Perilaku UI dropdown
- Keyboard navigation (arrow up/down + Enter), clear button, empty state "Tidak ditemukan", loading state saat fetch.
- Combobox mempertahankan nilai tersimpan saat edit item (prefill dari item yang diedit).

---

## Stack yang disarankan
React + TypeScript + Vite, TailwindCSS, React Query (key `['job-standards']` dan `['stock-parts']`, invalidate setelah mutasi), toaster. API client: `const json = await res.json(); if (!res.ok) throw new Error(json.error.message); return json.data.data`.

---

## Definisi "Done"
1. Halaman Katalog Jasa dengan list + search + filter kategori + CRUD (create/edit/delete sesuai role).
2. Form job standard berisi `standard_minutes` (estimasi waktu) dengan pratinjau durasi.
3. Saat tambah item di Service Order: dropdown **searchable** untuk jasa & part yang auto-fill description/price/minutes/part_id.
4. Dropdown mendukung keyboard nav, loading, empty state, dan opsi input manual.
5. Error backend tampil sebagai toast.