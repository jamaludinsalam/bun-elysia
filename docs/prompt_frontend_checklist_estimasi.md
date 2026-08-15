# Frontend: Checklist Kendaraan & Estimasi Biaya (bagian dari Service Order)

Buatlah halaman **Checklist Kendaraan** dan **Estimasi Biaya** untuk aplikasi bengkel (workshop). **Kedua halaman ini BUKAN modul mandiri** — keduanya adalah **queue view / antrian pekerjaan** yang menunjuk ke **Service Order (SO)**, karena di backend checklist (`checklist_items`) dan estimasi (item jasa/part) adalah relasi dari `service_orders`. Tidak ada data checklist/estimasi tanpa SO.

Semua response dibungkus wrapper `{ success, data, error }` — payload aktual selalu di `data.data`. Field uang (`estimated_total`, `paid_amount`, `unit_price`, `subtotal`) berupa **string numeric** — parsing jadi number saat hitung di frontend.

## Prinsip Alur (wajib dipahami)

```
Buat SO (SA) → [Checklist Kendaraan] → [Estimasi Biaya] → Approve → Pengerjaan → Pembayaran
   DRAFT            CHECKLIST           ESTIMATED          APPROVED    IN_PROGRESS   DONE
```

- **Checklist Kendaraan** = tahap pemeriksaan fisik kendaraan yang merefer SO yang baru dibuat. SO berstatus `DRAFT`/`CHECKLIST`.
- **Estimasi Biaya** = tahap menyusun item jasa & part + total biaya, merefer SO yang sudah ber-checklist. SO berstatus `CHECKLIST`/`ESTIMATED` (butuh submit & approve).
- Checklist/estimasi **hanya bisa diubah** saat SO berstatus `DRAFT`/`CHECKLIST`/`ESTIMATED`/`APPROVED` (belum mulai dikerjakan).

## Matriks Akses (dari backend — guard permission-based)

| Aksi | Endpoint | Permission | Role yang bisa |
|------|----------|-----------|----------------|
| Buat item checklist | `POST /:id/checklist` | `checklist.create` (own) | Service Advisor, Kepala SA, Kepala Mekanik, Pimpinan Unit |
| Ubah hasil item checklist | `PUT /:id/checklist/:itemId` | `checklist.update` (own) | SA, Kepala SA, **Mekanik**, Kepala Mekanik |
| Approve checklist (QC) | *(belum ada endpoint)* | `checklist.approve` (unit) | Kepala Mekanik |
| Tambah item jasa/part | `POST /:id/items` | `estimation.create` (own) | Service Advisor, Kepala SA, Pimpinan Unit |
| Edit/hapus item | `PUT`/`DELETE /:id/items/:itemId` | `estimation.update` (own) | SA, Kepala SA, Pimpinan Unit |
| Submit estimasi | `POST /:id/submit-estimate` | `estimation.update` (own) | SA, Kepala SA, Pimpinan Unit |
| Approve estimasi | `POST /:id/approve` | `estimation.approve` (own/unit) | SA (self-approve), Kepala SA, Pimpinan Unit |
| Konfirmasi customer | `POST /:id/customer-approve` | `service_order.update` (own) | SA, Kepala SA, Pimpinan Unit |
| Lihat SO | `GET /:id` | `service_order.read` | Semua role bengkel + holding |

> **Mekanik TIDAK bisa** membuat checklist baru, menambah item estimasi, submit/approve estimasi. Mekanik hanya bisa **mengubah hasil item checklist** (OK/NOT_OK/NA + notes) — ini aksinya saat pemeriksaan kendaraan.
> **Holding** hanya bisa membaca (read), tidak bisa create/update — menu hanya tampil read-only.

---

## ENDPOINT REFERENSI

### Auth & helper
- `POST /identity/auth/login` body `{ email, password }` → `data.data.accessToken` (Bearer)
- `GET /identity/auth/me` → `data.data.roles[]` untuk role saat ini (sembunyikan tombol aksi sesuai matriks)
- `GET /bengkel/parts` → daftar sparepart untuk dropdown item part (`id`, `name`, `price`)

### List SO dengan filter status (untuk kedua halaman)
**GET /bengkel/service-orders?status=<order_status>**
Response `data.data` = array objek order (tanpa `items`/`checklist_items`). Field utama per item:
```jsonc
{
  "id": "uuid",
  "order_no": "SO-20260813-0013",
  "vehicle": { "plat_no": "DR 7777 AA", "merk": "Toyota", "model": "Avanza", "tahun": 2022, "warna": "Hitam" },
  "customer": { "name": "PT Transport Nusantara", "phone": "021-5550011" },
  "complaint": "string | null",
  "order_status": "CHECKLIST",
  "estimated_total": 0,                  // NUMBER di list
  "created_at": "2026-08-13T09:32:32.613Z",
  "sa_employee": null, "mechanic": null   // { id, full_name, job_title } bila terisi
}
```

### Detail SO (untuk membuka halaman kerja)
**GET /bengkel/service-orders/:id**
Response `data.data` = objek order + dua relasi array:
- `items[]`:
```jsonc
{
  "id": "uuid",
  "item_type": "part",                 // "part" | "service"
  "description": "Oli 1L",
  "part_id": "uuid | null",
  "qty": 1,
  "unit_price": "60000.00",            // STRING
  "subtotal": "60000.00",              // STRING
  "standard_minutes": null,
  "notes": null
}
```
- `checklist_items[]`:
```jsonc
{
  "id": "uuid",
  "label": "Rem",                      // snapshot label kondisi
  "result": "OK",                      // "OK" | "NOT_OK" | "NA"
  "notes": null,
  "checked_by": "uuid | null",
  "created_at": "..."
}
```

### Checklist
- `POST /bengkel/service-orders/:id/checklist`
  Body: `{ items: [{ label: string, result: "OK"|"NOT_OK"|"NA", notes?: string }] }` → 201, `data.data` = array checklist baru. **Saat DRAFT otomatis naik ke CHECKLIST.**
- **`PUT /bengkel/service-orders/:id/checklist/:itemId`** *(endpoint baru)*
  Body: `{ result?: "OK"|"NOT_OK"|"NA", notes?: string }` → `data.data` = item ter-update. Hanya saat status editable.

### Template checklist standar (otomatis saat buat SO)
> Saat SA **membuat SO baru**, backend otomatis memuat item dari **template default** (`is_default=true`) milik company → SO langsung berstatus `CHECKLIST` dengan item standar terisi. SA tetap bisa menambah item manual dan/atau menambah item dari template lain.
- **`GET /bengkel/service-orders/checklist-templates`** → `data.data` = array `{ id, name, code, is_default, is_active }`. Untuk dropdown "Tambah dari template".
- **`POST /bengkel/service-orders/:id/checklist/load-template`** body `{ template_id }` → 201, `data.data` = array item checklist yang baru ditambahkan. Item template **menambah** daftar (tidak menghapus item manual). Validasi: SO masih `DRAFT`/`CHECKLIST`/`ESTIMATED`/`APPROVED`.
- Template item di-checklist memiliki `template_item_id` (nullable). Item buatan manual: `template_item_id: null`.
- **Manajemen template (CRUD)** — khusus **supervisor** (superadmin, Pimpinan Unit, Kepala SA, Kepala Mekanik), bukan SA biasa:
  - `GET /bengkel/checklist-templates` → daftar template + `items[]` (`{ id, label, sort_order }`)
  - `GET /bengkel/checklist-templates/:id`
  - `POST /bengkel/checklist-templates` body `{ name, code?, is_default?, items?: [{ label }] }`
  - `PUT /bengkel/checklist-templates/:id` body `{ name?, code?, is_default?, is_active? }`
  - `DELETE /bengkel/checklist-templates/:id`
  - `POST /bengkel/checklist-templates/:id/items` body `{ label, sort_order? }`
  - `PUT /bengkel/checklist-templates/:id/items/:itemId` body `{ label?, sort_order?, is_active? }`
  - `DELETE /bengkel/checklist-templates/:id/items/:itemId`

### Foto evidence checklist item (opsional, banyak foto per item)
> Setiap item checklist bisa dilampiri **banyak foto** (bukti kondisi, misal bumper lecet). Semua foto **opsional** — tidak ada item yang wajib difoto, bahkan saat `result=NOT_OK`. Flow 3 langkah:
1. **`POST /uploads/presign`** body:
   ```jsonc
   { "filename": "bumper-lecet.png", "content_type": "image/png",
     "uploadable_type": "checklist_photo", "uploadable_id": "<checklistItemId>" }
   ```
   → 201 `data.data` = `{ fileUploadId, objectKey, presignedUrl, expiresInSeconds, maxSizeBytes, allowedContentTypes }`. Konteks `checklist_photo`: hanya `image/jpeg|png|webp`, maks **5MB**.
2. **Upload langsung** ke `presignedUrl` dengan `PUT` (header `Content-Type` sama). 200 = sukses.
3. **`POST /uploads/:fileUploadId/confirm`** → `data.data.status = "active"`.

- **Hapus foto**: **`DELETE /uploads/:fileUploadId`** (tanpa body). Soft-delete + object di MinIO ikut dihapus. Hanya file `active` yang bisa dihapus (`pending_confirmation` → 409 "File belum dikonfirmasi."). Idempotent — file yang sudah non-active tetap sukses. Efek: foto hilang dari `photos[]` detail SO dan `GET /uploads/:id/url` langsung 404. Akses hanya untuk user company yang sama (holding boleh semua).
- **Preview foto**: **`GET /uploads/:fileUploadId/url`** → `data.data = { url, expires_in_seconds, file }`. 404 kalau file non-active/object sudah terhapus. 403 untuk user company lain.

### Checklist item dengan foto (di detail SO)
Detail SO (`GET /bengkel/service-orders/:id`) kini menyertakan per item checklist:
```jsonc
{
  "id": "uuid",
  "label": "KM / Odometer",
  "result": "OK",
  "notes": null,
  "template_item_id": "uuid | null",       // asal dari template standar
  "photos": [                                // array foto aktif (sudah presigned GET URL)
    { "id": "uuid", "url": "http://.../presigned-url" }
  ]
}
```
Foto yang gagal generate URL (object sudah terhapus) otomatis di-skip backend.

### Items (jasa & part)
- `POST /bengkel/service-orders/:id/items`
  Body: `{ item_type: "service"|"part", description: string, qty?: number>=1, unit_price?: number>=0, standard_minutes?: number>=0, part_id?: uuid, notes?: string }` → 201
- `PUT /bengkel/service-orders/:id/items/:itemId` Body: `{ description?, qty?, unit_price?, standard_minutes?, part_id?, notes? }`
- `DELETE /bengkel/service-orders/:id/items/:itemId` → 204

### Transisi status
- `POST /bengkel/service-orders/:id/submit-estimate` — `DRAFT`/`CHECKLIST` → `ESTIMATED`
- `POST /bengkel/service-orders/:id/approve` — `ESTIMATED` → `APPROVED`
- `POST /bengkel/service-orders/:id/customer-approve` — `APPROVED` → `IN_PROGRESS` (kunci item & checklist)

### Error handling
Backend mengembalikan HTTP status + body `{ success: false, data: null, error: { message } }`. Tampilkan `error.message` di toast. Khusus 403: tampilkan pesan "Anda tidak punya akses untuk aksi ini."

---

## FITUR HALAMAN

### 1. Halaman Checklist Kendaraan (queue SO yang perlu di-checklist)
- **Sumber data**: `GET /bengkel/service-orders?status=DRAFT` dan `?status=CHECKLIST` (gabung, urut `created_at` desc). Tampilkan kartu/baris: `order_no`, `vehicle.plat_no` + `merk/model`, `customer.name`, `complaint`, badge `order_status`, `created_at`.
- Setiap baris menampilkan progress checklist: **jumlah item terisi / total** (hitungan dari detail SO bila perlu, atau badge "Belum ada checklist").
- Klik baris → **buka halaman kerja Checklist Kendaraan** (bagian 3) untuk SO tersebut.
- Kosongkan = "Tidak ada kendaraan menunggu checklist" (bukan error).

### 2. Halaman Estimasi Biaya (queue SO yang perlu di-estimasi)
- **Sumber data**: `GET /bengkel/service-orders?status=CHECKLIST` dan `?status=ESTIMATED` (gabung). Tampilkan: `order_no`, `vehicle`, `customer`, `complaint`, badge status, dan `estimated_total` (format Rupiah).
- Dua tab/sub-seksi yang berguna:
  - **Perlu Disusun** (CHECKLIST): SO yang checklist-nya selesai tapi belum ada estimasi → tombol "Susun Estimasi".
  - **Menunggu Approve** (ESTIMATED): SO yang sudah di-submit tapi belum di-approve → tombol "Review & Approve".
- Klik baris → buka halaman kerja Estimasi (bagian 4).
- Tombol aksi **hanya tampil sesuai role** (lihat matriks): Mekanik tidak melihat tombol Susun/Approve.

### 3. Halaman Kerja Checklist Kendaraan (per SO)
Header: `order_no`, badge `order_status`, info vehicle (plat, merk, model, tahun, warna) + customer, `complaint`.
- **Item standar otomatis**: saat SO baru dibuka, daftar `checklist_items[]` sudah berisi item dari template default (mis. "KM / Odometer", "Level air radiator", "Tekanan angin ban", "Kondisi bumper depan", dst). SA tidak perlu mengetik manual untuk item standar.
- **Form tambah checklist** (multi-item): input `label` (placeholder contoh: "Rem", "Ban", "Oli", "Kampas", "Filter"), dropdown `result` (OK/NOT_OK/NA), textarea `notes` (optional). Tombol "Tambah" append ke daftar sebelum submit → kirim array via `POST /:id/checklist`. **Hanya role dengan `checklist.create`**.
- **Tambah dari template**: dropdown dari `GET /service-orders/checklist-templates` → pilih → `POST /:id/checklist/load-template`. Item template langsung masuk ke daftar (bisa diulang untuk template lain).
- **Daftar checklist terisi** (`checklist_items[]`): tiap item tampilkan `label`, badge `result` berwarna (OK=green, NOT_OK=red, NA=gray), `notes`, nama `checked_by` bila ada, dan indikator item template (mis. ikon kecil + tooltip "standar") bila `template_item_id` terisi.
- **Ubah hasil** (per item): dropdown `result` + textarea `notes` inline → `PUT /:id/checklist/:itemId`. **Role dengan `checklist.update`** (termasuk mekanik).
- **Foto evidence per item** (opsional, semua role yang bisa edit item): tombol kamera/tambahkan foto pada tiap item → multi-file upload mengikuti flow **presign → PUT → confirm** (lihat endpoint di atas). Tampilkan preview thumbnail foto yang sudah ada (`item.photos[].url`); tiap foto punya tombol hapus (hapus = delete record, wajib konfirmasi). Semua foto opsional — jangan wajibkan, bahkan untuk NOT_OK. Akan tetapi untuk item `NOT_OK` tampilkan placeholder "Tambahkan foto bukti" (opsional).
- Setelah item cukup → tombol **"Lanjut ke Estimasi"** yang mengarah ke halaman Estimasi SO tersebut (SO kini berstatus CHECKLIST).
- Sembunyikan semua form saat status sudah `APPROVED`/`IN_PROGRESS`/dst (read-only); foto tetap tampil read-only (pakai URL presigned yang sudah tersedia, atau refresh detail saat kadaluarsa).

### 4. Halaman Kerja Estimasi Biaya (per SO)
Header sama seperti bagian 3 + ringkasan status.
- **Tabel item estimasi** (`items[]`): kolom `item_type` badge (service=blue, part=amber), `description`, `qty`, `unit_price` (Rupiah), `subtotal` (Rupiah), `standard_minutes` (format "45 mnt"). Footer: **Total** = sum `subtotal`, dan `total_standard_minutes`.
- **Form tambah item**: pilih tipe:
  - `part` → dropdown dari `/bengkel/parts` (pilih part → otomatis isi `description` + `unit_price` dari harga part, `part_id` ikut). Boleh override qty/harga.
  - `service` → input manual `description`, `unit_price`, `standard_minutes`, `qty`.
- **Edit/hapus item**: per baris, aksi edit (modal) & hapus (konfirmasi). Setiap perubahan → `recomputeTotals` otomatis di backend, jadi **refresh detail SO** setelah aksi.
- **Tombol aksi transisi** sesuai status (hanya untuk role ber-izin):
  - `CHECKLIST` (belum di-submit): **"Submit Estimasi"** → `POST /:id/submit-estimate` → status `ESTIMATED`. Konfirmasi dulu (estimasi terkunci untuk review).
  - `ESTIMATED`: **"Approve"** → `POST /:id/approve` → `APPROVED`. Untuk SA = self-approve; untuk Kepala SA/Pimpinan = approve lintas. Tampilkan konfirmasi "Setujui estimasi ini?".
  - `APPROVED`: **"Konfirmasi Customer"** → `POST /:id/customer-approve` → `IN_PROGRESS`. Konfirmasi kuat (mengunci item & checklist).
- Ringkasan approval: tampilkan `is_self_approved`, `approved_by`, `approved_at`, `customer_approved_at` bila ada.
- Setelah `APPROVED`, semua form disembunyikan (read-only) → tampilkan pesan "Estimasi telah disetujui, kendaraan masuk pengerjaan."

### Navigasi antar halaman
- Dari Checklist Kendaraan → klik SO → halaman checklist → "Lanjut ke Estimasi" → halaman estimasi SO yang sama → kembali "Kembali" ke queue semula.
- Sidebar menu "Operasional Bengkel" → Checklist Kendaraan & Estimasi Biaya mengarah ke kedua queue ini.

### Stack yang disarankan
React + TypeScript + Vite, TailwindCSS, React Query (query key per SO + invalidate setelah setiap aksi). API client bungkus response: `const json = await res.json(); if (!res.ok) throw new Error(json.error?.message); return json.data.data`.

---

## Definisi "Done"
1. Halaman Checklist Kendaraan menampilkan queue SO `DRAFT`/`CHECKLIST` yang mengarah ke halaman kerja checklist SO.
2. Halaman Estimasi Biaya menampilkan queue SO `CHECKLIST`/`ESTIMATED` dengan tab Perlu Disusun / Menunggu Approve.
3. Halaman kerja checklist: saat membuka SO baru, item standar template otomatis tampil; tambah item manual, tambah dari template, ubah hasil per item berjalan; form sesuai role (mekanik hanya update hasil).
4. Foto evidence per item: upload multi-foto (presign → PUT → confirm), preview (`GET /uploads/:id/url`), dan hapus (`DELETE /uploads/:id`) berjalan; semua opsional; foto yang dihapus langsung hilang dari daftar; tampil read-only setelah status terkunci.
5. Halaman kerja estimasi: tambah/edit/hapus item, total otomatis, submit → approve → konfirmasi customer berjalan end-to-end.
6. Akses dikontrol per role: mekanik gagal (403) saat submit/approve; holding read-only; SA & pimpinan berhasil penuh.
7. Error backend tampil sebagai toast; state di-refresh setelah setiap aksi.