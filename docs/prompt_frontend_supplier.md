# Frontend: Supplier & Daftar Harga Supplier + Invoice Supplier

Buatlah 3 halaman untuk modul pembelian dengan **UI/UX yang menarik dan mudah dipahami**:

1. **Daftar Supplier** (`/purchasing/suppliers`) — CRUD supplier.
2. **Daftar Harga Supplier** (`/purchasing/supplier-prices`) — price list per supplier + riwayat perubahan harga.
3. **Invoice Supplier** (`/purchasing/invoice-supplier`) — pencatatan invoice dari supplier + upload bukti transfer (Finance).

Akses utama: **packman** (kelola supplier, harga, dan buat invoice). **Finance** dapat melihat & upload bukti transfer. Semua di bawah `scope=own`.

Semua response dibungkus `{ success, data, error }` — payload di `data.data`. Saat `!res.ok`, tampilkan `error.message` sebagai toast.

---

## ENDPOINT REFERENSI (sudah diverifikasi dengan data riil)

### A. Supplier — `/purchasing/suppliers`
Guard: packman, `scope=own`.

**GET /purchasing/suppliers?search=** → `data.data` = array:
```jsonc
{
  "id": "cb916ac8-6822-47b0-8430-569b9d441616",
  "company_id": "uuid",
  "code": "SUP-001",
  "name": "PT Sumber Part",
  "contact_person": "Pak Budi",
  "phone": "081234567890",
  "email": "budhi@sumberpart.co.id",
  "address": "Jl. Industri No. 5",
  "npwp": "02.111.222.3-444.000",
  "is_active": true,
  "created_at": "...", "updated_at": "..."
}
```
- `POST /` body: `{ code(min1), name(min2), contact_person?, phone?, email?(format email), address?, npwp? }` → 201
- `PUT /:id` body (optional): `{ code?, name?, contact_person?, phone?, email?, address?, npwp?, is_active? }`
- `DELETE /:id` → 204

### B. Daftar Harga Supplier — `/purchasing/suppliers/:id/prices`
Guard: packman, `scope=own`.

**GET /purchasing/suppliers/:id/prices** → `data.data` = array:
```jsonc
{
  "id": "abf8e7fc-71ef-4b65-8116-f7c919245339",
  "company_id": "uuid",
  "supplier_id": "cb916ac8-...",
  "part_id": "uuid | null",
  "part_no": "PN-OLI-5W30",
  "part_name": "Oli Mesin 5W-30 1L",
  "unit": "pcs",
  "unit_price": 47000,          // NUMBER (bukan string di sini)
  "valid_from": null,           // tanggal mulai berlaku
  "valid_to": null,             // tanggal berakhir
  "is_active": true,
  "created_at": "...", "updated_at": "..."
}
```
- `POST /purchasing/suppliers/:id/prices` body:
  `{ part_id?, part_no?, part_name(min2 — wajib), unit?, unit_price(>=0 — wajib), valid_from?, valid_to? }` → 201
- `PUT /purchasing/suppliers/:id/prices/:priceId` body (optional): `{ part_id?, part_no?, part_name?, unit?, unit_price?, valid_from?, valid_to?, is_active? }` — **update harga otomatis mencatat history**
- `DELETE /purchasing/suppliers/:id/prices/:priceId` → 204

**GET /purchasing/suppliers/:id/prices/history** → riwayat perubahan harga:
```jsonc
{
  "id": "ca9a4a86-...",
  "supplier_id": "uuid",
  "price_list_id": "abf8e7fc-...",   // harga terkait
  "part_no": "PN-OLI-5W30",
  "part_name": "Oli Mesin 5W-30 1L",
  "old_price": "45000.00",           // STRING
  "new_price": "47000.00",           // STRING
  "changed_by": "uuid",
  "created_at": "..."
}
```

### C. Invoice Supplier — `/purchasing/invoices-supplier`
Guard: baca = finance + packman; **create & bukti transfer = packman**; **presign/confirm bukti = finance**.

**GET /purchasing/invoices-supplier** → `data.data` = array:
```jsonc
{
  "company_id": "uuid",
  "supplier_name": "PT Sumber Part",
  "invoice_no": "INV-SUP-001",
  "amount": 225000,                 // NUMBER
  "status": "DRAFT",                // DRAFT | PAID | COMPLETED
  "notes": "Invoice restock oli",
  "id": "5e56f909-...",
  "created_at": "...", "updated_at": "..."
}
```
- `POST /purchasing/invoices-supplier` body: `{ supplier_name(min1), invoice_no(min1), amount?(>=0), notes? }` → 201, status DRAFT.
- `POST /purchasing/invoices-supplier/:id/payment-proof/presign` (Finance) body: `{ filename, content_type }` → response `{ fileUploadId, presignedUrl, objectKey, expiresInSeconds, maxSizeBytes, allowedContentTypes }` (buat 2 langkah ala foto: presign → PUT MinIO → confirm).
- `POST /purchasing/invoices-supplier/:id/payment-proof/:fileId/confirm` (Finance) → record jadi `active`.
- `GET /purchasing/invoices-supplier/:id/payment-proof` → array bukti: `{ id, original_filename, content_type, size_bytes, status, url }` (url = presigned GET).

Catatan: alur pembayaran (set status PAID) dilakukan via alur invoice supplier yang ada; bukti transfer dilampirkan oleh Finance. Status `PAID`/`COMPLETED` tidak bisa diubah setelah final (guard di service).

### Error handling
HTTP status sesuai + `{ success:false, data:null, error:{ message, details:null } }`. Tampilkan `error.message` (misal "Supplier tidak ditemukan", "Harga tidak ditemukan", "Code already exists").

---

## DESAIN UI/UX — prinsip wajib

### Halaman 1: Daftar Supplier
- **List**: kartu/tabel supplier — `code` (badge), `name`, `contact_person` + `phone`, `email`, `is_active`, jumlah harga terdaftar (bila ada).
- **Search field** → `?search=`.
- **Detail supplier** (drawer): info lengkap + **tab harga** (ringkasan price list) + tombol "Kelola Harga" (redirect ke halaman harga) + Edit/Nonaktifkan/Hapus.
- **Form Create/Edit**: code (wajib, unik), name (wajib), contact_person, phone, email, address, npwp. Edit: checkbox is_active.
- Empty state + CTA ("Belum ada supplier. Tambahkan supplier pertama.").

### Halaman 2: Daftar Harga Supplier
**Konsep**: menampilkan price list per supplier + riwayat perubahan.

- **Pemilih supplier** di atas (dropdown/tabs supplier) — pilih supplier, tampilkan harga miliknya.
- **Tabel harga**: `part_no` (badge), `part_name`, `unit`, `unit_price` (Rupiah, tebal), `valid_from`/`valid_to` (badge "Berlaku saat ini" bila dalam rentang), `is_active`.
- **Tombol "+ Tambah Harga"** → modal form: pilih part dari dropdown searchable (`/bengkel/stock-parts` → autofill part_no/part_name/unit) ATAU input manual; unit_price (wajib), valid_from/valid_to (date picker).
- **Edit harga** → modal (unit_price dll) — **setelah update, tampilkan toast "Riwayat harga tercatat"**.
- **Riwayat harga**: tombol/ikon "Riwayat" per baris → drawer berisi GET `/:id/prices/history` (old_price → new_price, `changed_by`, `created_at`) — tampilkan sebagai timeline/daftar dengan panah "45.000 → 47.000".
- **Perbandingan menarik (opsional)**: kalau part sama di beberapa supplier, tampilkan tabel **perbandingan harga antar supplier** (supplier vs harga, tandai termurah hijau) — sangat berguna untuk packman memilih supplier.

### Halaman 3: Invoice Supplier
- **List**: tabel — `invoice_no`, `supplier_name`, `amount` (Rupiah), `status` (badge DRAFT=amber/PAID=hijau/COMPLETED=biru), `created_at`. Filter status (client).
- **Detail** (klik baris): header invoice + notes + status; **section "Bukti Transfer"**:
  - List bukti dari GET `/:id/payment-proof` — tampilkan thumbnail/file name + ukuran + link presigned URL.
  - Tombol **"Upload Bukti"** (role finance) → alur presign → PUT MinIO → confirm (sama seperti upload foto profil).
- **Form Buat Invoice** (packman): supplier_name, invoice_no (wajib), amount (rupiah), notes.
- **Ringkasan pembayaran**: tampil total invoice DRAFT vs PAID (opsional di list).

### Gaya umum
- Badge status berwarna, format Rupiah (Intl.NumberFormat id-ID; `unit_price` number di prices, tapi `old_price`/`new_price` string di history → `Number()` dulu).
- Loading skeleton + empty state + toast sukses/error.
- Ikon per entity (supplier=🏭/building, harga=🏷️/tag, invoice=🧾/receipt).

---

## Stack yang disarankan
Next.js + TypeScript, shadcn/ui, TailwindCSS, toaster. React Query (key `['suppliers']`, `['supplier-prices', supplierId]`, `['price-history', supplierId]`, `['invoices-supplier']`, invalidate berantai). API client: `const json = await res.json(); if (!res.ok) throw new Error(json.error.message); return json.data.data`.

---

## Definisi "Done"
1. Daftar Supplier: list + search + CRUD + detail dengan tab harga.
2. Daftar Harga Supplier: pilih supplier → price list → tambah/edit/delete + **riwayat harga** (old→new, changed_by) + (opsional) perbandingan harga antar supplier.
3. Invoice Supplier: list + detail + buat + **upload bukti transfer** (presign→PUT→confirm) oleh finance.
4. Badge status, format Rupiah, empty state, loading skeleton.
5. Error backend tampil sebagai toast.