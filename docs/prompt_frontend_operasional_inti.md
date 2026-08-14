# Frontend: Modul Operasional Inti Bengkel — Customer, Vehicle, Stock Part

Buatlah 3 halaman CRUD untuk aplikasi bengkel (workshop) yang terhubung ke API berikut. Semua response dibungkus wrapper `{ success, data, error }` — payload aktual di `data.data`. Saat `!res.ok`, tampilkan `error.message` sebagai toast/alert.

Auth: `POST /identity/auth/login` `{ email, password }` → `data.data.accessToken` (Bearer) + `refreshToken`.

Catatan umum:
- Field `purchase_price`, `selling_price`, `subtotal` berupa **string numeric** ("65000.00") — parse saat tampil.
- Halaman list menampilkan badge untuk `customer_type` dan status `is_active`.
- Setiap halaman: **list (tabel + search)**, **form create**, **form edit**, **hapus (konfirmasi)**.
- Setelah create/update/delete → invalidasi query agar list ter-refresh.

---

## ENDPOINT REFERENSI (sudah diverifikasi)

### A. Customer — GET/POST/PUT/DELETE `/bengkel/customers`

**GET /bengkel/customers** → `data.data` = array:
```jsonc
{
  "id": "51dba137-36fa-46da-b7d8-a140f733d5ad",
  "company_id": "392862cc-b728-4893-9f3c-8a0f95f1d997",
  "customer_type": "corporate",        // "individual" | "corporate"
  "name": "PT Transport Nusantara",
  "phone": "021-5550011",
  "email": null,
  "address": null,
  "npwp": "01.234.567.8-901.000",
  "pic_name": "Andi",                  // PIC untuk corporate
  "pic_phone": "081298765432",
  "is_active": true,
  "created_at": "2026-08-13T09:12:55.350Z",
  "updated_at": "2026-08-13T09:12:55.350Z",
  "vehicles": [                        // relasi kendaraan milik customer
    { "id": "uuid", "plat_no": "DR 7777 AA", "merk": "Toyota", "model": "Avanza", "tahun": 2022 }
  ]
}
```

- `POST /bengkel/customers` body:
  `{ customer_type?: "individual"|"corporate" (default individual), name: string(min 2), phone?, email?, address?, npwp?, pic_name?, pic_phone? }` → 201, `data.data` = customer
- `PUT /bengkel/customers/:id` body (semua optional): `{ customer_type?, name?(min 2), phone?, email?, address?, npwp?, pic_name?, pic_phone?, is_active? }`
- `DELETE /bengkel/customers/:id` → 204, body kosong

### B. Vehicle — GET/POST/PUT/DELETE `/bengkel/vehicles`

**GET /bengkel/vehicles** → `data.data` = array:
```jsonc
{
  "id": "095d1b43-a6a1-4dfa-b1bc-59fa708176e1",
  "company_id": "392862cc-b728-4893-9f3c-8a0f95f1d997",
  "customer_id": "51dba137-36fa-46da-b7d8-a140f733d5ad",
  "nomor_rangka": "MHFJV56J0K9TEST01",
  "nomor_mesin": "2NR99999",
  "plat_no": "DR 7777 AA",
  "merk": "Toyota",
  "model": "Avanza",
  "tahun": 2022,
  "warna": "Hitam",
  "kilometer": 20000,
  "is_active": true,
  "created_at": "2026-08-13T09:31:39.410Z",
  "updated_at": "2026-08-13T09:31:39.410Z",
  "customer": { "id": "uuid", "customer_type": "corporate", "name": "PT Transport Nusantara", "phone": "021-5550011" }
}
```

- `POST /bengkel/vehicles` body:
  `{ customer_id: uuid (wajib), nomor_rangka: string(min 5), nomor_mesin?, plat_no?, merk?, model?, tahun?(1900-2100), warna?, kilometer?(>=0) }` → 201
- `PUT /bengkel/vehicles/:id` body (semua optional): `{ customer_id?, nomor_mesin?, plat_no?, merk?, model?, tahun?, warna?, kilometer?, is_active? }` — **`nomor_rangka` tidak bisa diedit** (tidak ada di schema PUT)
- `DELETE /bengkel/vehicles/:id` → 204

### C. Stock Part — `/bengkel/stock-parts`

**GET /bengkel/stock-parts?search=&low_stock=true** → `data.data` = array:
```jsonc
{
  "id": "fd47aed5-3b9f-4894-82b5-f7c430fbc96d",
  "company_id": "392862cc-b728-4893-9f3c-8a0f95f1d997",
  "part_no": "PN-OLI-5W30",
  "name": "Oli Mesin 5W-30 1L",
  "category": "Pelumas",
  "unit": "pcs",
  "stock_qty": 7,
  "min_stock": 5,
  "purchase_price": "45000.00",    // STRING numeric
  "selling_price": "65000.00",     // STRING numeric
  "location": "Rak A-02",
  "is_active": true,
  "created_at": "2026-08-13T08:42:33.476Z",
  "updated_at": "2026-08-14T09:46:14.836Z"
}
```
Query optional: `search` (cari part_no/name), `low_stock=true` (filter stok ≤ min_stock).

**GET /bengkel/stock-parts/:id/movements** → `data.data` = array riwayat mutasi:
```jsonc
{
  "id": "37be9f0f-9e20-47f2-a768-613ecfb13089",
  "company_id": "uuid",
  "part_id": "fd47aed5-...",
  "movement_type": "OUT",          // "IN" | "OUT"
  "qty": 4,
  "before_qty": 11,
  "after_qty": 7,
  "reason": "service_order_used",  // IN: purchase_received|adjustment|return|initial_stock
                                   // OUT: service_order_used|adjustment|return
  "reference_type": "service_order",
  "reference_id": "71cb26c1-742b-45d1-8859-6fb74e622e35",
  "notes": "Dipakai untuk service order 71cb26c1-...",
  "created_by": null,
  "created_at": "2026-08-14T09:46:14.836Z"
}
```

- `POST /bengkel/stock-parts` body:
  `{ part_no: string(min 1), name: string(min 2), category?, unit?, initial_stock?(int>=0), min_stock?(int>=0), purchase_price?(>=0), selling_price?(>=0), location? }` → 201
- `PUT /bengkel/stock-parts/:id` body (semua optional): `{ part_no?, name?, category?, unit?, min_stock?, purchase_price?, selling_price?, location?, is_active? }` — **`stock_qty` dan `initial_stock` tidak bisa diedit langsung** (ubah via stock-in/out)
- `DELETE /bengkel/stock-parts/:id` → 204
- `POST /bengkel/stock-parts/:id/stock-in` body:
  `{ qty: int>=1, reason?: "purchase_received"|"adjustment"|"return"|"initial_stock", reference_type?, reference_id?(uuid), notes? }` → 201, `data.data` = part terbaru
- `POST /bengkel/stock-parts/:id/stock-out` body:
  `{ qty: int>=1, reason?: "service_order_used"|"adjustment"|"return", reference_type?, reference_id?(uuid), notes? }` → 201 (backend cek stok cukup, error bila kurang)

### Error handling
HTTP status sesuai + `{ success:false, data:null, error:{ message, details:null } }`. Tampilkan `error.message` (misal "Stok tidak cukup").

---

## FITUR HALAMAN YANG DIMINTA

### 1. Halaman Customer
- Tabel: `customer_type` (badge), `name`, `phone`, `email`, `pic_name`, jumlah `vehicles` (badge count), `is_active` (badge Aktif/Nonaktif).
- Search field (filter di client atas name/phone/email).
- Tombol **"Tambah Customer"** → form create.
- Klik baris → **detail panel/drawer** yang menampilkan info lengkap (termasuk address, npwp, pic_phone) + daftar `vehicles[]` milik customer + tombol "Tambah Kendaraan" (redirect ke form vehicle dengan customer terisi) + tombol Edit/Hapus.
- Form create/edit:
  - Radio **Tipe Customer**: individual / corporate.
  - Saat corporate → tampilkan field tambahan `npwp`, `pic_name`, `pic_phone`.
  - Field: name (wajib), phone, email (validasi format), address.
- Hapus dengan dialog konfirmasi.

### 2. Halaman Vehicle
- Tabel: `plat_no`, `merk` + `model` + `tahun`, `warna`, `nomor_rangka`, `kilometer`, `customer.name`, `is_active`.
- Search field (filter plat/merk/model/nomor_rangka).
- Dropdown filter customer (opsional).
- Tombol **"Tambah Kendaraan"** → form dengan dropdown customer (wajib, dari `/bengkel/customers`).
- Edit: `nomor_rangka` tampil readonly (tidak bisa diubah), sisanya bisa diedit.
- Hapus dengan konfirmasi.

### 3. Halaman Stock Part
- **Header rekap**: total part, jumlah part dengan stok ≤ min_stock (low stock) — badge merah.
- Tabel: `part_no`, `name`, `category`, `unit`, `stock_qty` (badge merah jika ≤ `min_stock`), `min_stock`, `selling_price`, `purchase_price`, `location`, `is_active`.
- Search field → panggil `/bengkel/stock-parts?search=`.
- Toggle/checkbox **"Hanya Low Stock"** → `?low_stock=true`.
- Klik baris → **detail part**: info lengkap + tombol aksi **Stok Masuk** & **Stok Keluar** + **riwayat mutasi** (tabel movements: movement_type badge IN/OUT, qty dengan tanda +/-, before_qty → after_qty, reason (label ramah: `purchase_received`→"Pembelian", `service_order_used`→"Pemakaian Servis", `adjustment`→"Penyesuaian", `return`→"Retur", `initial_stock`→"Stok Awal"), notes, created_at).
- Form part: part_no (wajib), name (wajib), category, unit, initial_stock (hanya saat create), min_stock, purchase_price, selling_price, location.
- **Modal Stok Masuk**: qty (wajib), reason (dropdown), notes. → POST stock-in.
- **Modal Stok Keluar**: qty (wajib), reason (dropdown), notes. → POST stock-out. Tampilkan `error.message` saat stok tidak cukup.
- Edit & hapus dengan konfirmasi.

### Stack yang disarankan
React + TypeScript + Vite, TailwindCSS, React Query (query key per resource, invalidate setelah mutasi), toaster. API client: `const json = await res.json(); if (!res.ok) throw new Error(json.error.message); return json.data.data`.

---

## Definisi "Done"
1. 3 halaman (Customer, Vehicle, Stock Part) dengan list + search + create + edit + delete.
2. Detail customer menampilkan kendaraannya; detail part menampilkan riwayat mutasi.
3. Stock-in/out berfungsi dan stock_qty serta movements ter-refresh.
4. Badge low-stock & filter `low_stock` bekerja.
5. Error backend tampil sebagai toast.
