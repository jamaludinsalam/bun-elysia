# Frontend: Purchasing — Purchase Request → Purchase Order → Goods Receipt

Buatlah modul **Purchasing** end-to-end untuk aplikasi bengkel: mengelola **Purchase Request (PR)**, **Purchase Order (PO)**, dan **Goods Receipt (GRN)**. Fokus utama: **UI/UX yang menarik, jelas, dan mudah dipahami** untuk alur kerja 3 langkah ini.

Semua response dibungkus `{ success, data, error }` — payload di `data.data`. Saat `!res.ok`, tampilkan `error.message` sebagai toast.

## Alur bisnis (yang harus tergambar jelas di UI)
```
PR (DRAFT) --submit--> SUBMITTED --approve--> APPROVED --(buat PO)--> PO (DRAFT)
                                                              |
PO --send--> SENT --(terima barang)--> GRN (RECEIVED) --> auto stock-in
```
- **PR**: Packman (packman@gmail.com) buat & submit → pimpinan (agus@gmail.com) approve/reject.
- **PO**: Packman buat dari PR yang APPROVED (atau manual) → send → status SENT.
- **GRN**: Packman terima barang dari PO yang SENT → otomatis **stock-in** ke Stock Part.

Status:
- PR: `DRAFT → SUBMITTED → APPROVED → CONVERTED | REJECTED | CANCELLED`
- PO: `DRAFT → SENT → PARTIALLY_RECEIVED → RECEIVED | CANCELLED`
- GRN: `RECEIVED` (setelah diterima)

---

## ENDPOINT REFERENSI (sudah diverifikasi dengan data riil)

### A. Purchase Request — `/purchasing/purchase-requests`
**GET ?status=** → `data.data` = array:
```jsonc
{
  "id": "35adb50a-8064-421f-b3b0-4bfaab2a4b14",
  "company_id": "uuid",
  "pr_no": "PR-20260813-0001",
  "supplier_id": "cb916ac8-...",     // null jika belum ditentukan
  "requested_by": "uuid",
  "status": "CONVERTED",             // DRAFT|SUBMITTED|APPROVED|CONVERTED|REJECTED|CANCELLED
  "notes": "Restock oli untuk servis",
  "approved_by": "uuid | null",
  "approved_at": "2026-08-13T17:18:41.532Z | null",
  "created_at": "...", "updated_at": "...",
  "items": [{
    "id": "uuid", "purchase_request_id": "uuid", "part_id": "uuid|null",
    "part_no": "PN-OLI-5W30", "part_name": "Oli Mesin 5W-30 1L",
    "unit": "pcs", "qty": 5, "unit_price_estimate": "45000.00", "notes": null
  }],
  "supplier": { "id": "uuid", "name": "PT Sumber Part", "code": "SUP-001" }  // bila ada
}
```
- `POST /` body: `{ supplier_id?, notes?, items: [{ part_id?, part_no, part_name, unit?, qty(>=1), unit_price_estimate?, notes? }] }` → 201
- `PUT /:id` body: sama seperti create (semua optional kecuali items) — hanya saat DRAFT
- `POST /:id/submit` — DRAFT→SUBMITTED
- `POST /:id/approve` — SUBMITTED→APPROVED (hanya pimpinan/superadmin)
- `POST /:id/reject` — SUBMITTED→REJECTED (pimpinan/superadmin)
- `POST /:id/cancel` — batalkan

### B. Purchase Order — `/purchasing/purchase-orders`
**GET ?status=** → `data.data` = array:
```jsonc
{
  "id": "006c4f82-01d2-49e1-a6eb-9c1b7926907d",
  "company_id": "uuid",
  "po_no": "PO-20260813-0001",
  "purchase_request_id": "35adb50a-... | null",   // asal PR (null = manual)
  "supplier_id": "uuid",
  "created_by": "uuid",
  "status": "RECEIVED",   // DRAFT|SENT|PARTIALLY_RECEIVED|RECEIVED|CANCELLED
  "order_date": "2026-08-13", "expected_date": null,
  "notes": "PO dari PR restock",
  "created_at": "...", "updated_at": "...",
  "items": [{
    "id": "uuid", "purchase_order_id": "uuid", "part_id": "uuid|null",
    "part_no": "PN-OLI-5W30", "part_name": "Oli Mesin 5W-30 1L",
    "unit": "pcs", "qty": 5, "qty_received": 5, "unit_price": "45000.00", "notes": null
  }],
  "supplier": { "id": "uuid", "name": "PT Sumber Part" },
  "purchase_request": { "id": "uuid", "pr_no": "PR-20260813-0001" }  // bila ada
}
```
- `POST /` body: `{ purchase_request_id?, supplier_id?, order_date?, expected_date?, notes?, items?: [...] }` → 201. Saat `purchase_request_id` diisi, items diambil otomatis dari PR (approve mengubah PR jadi CONVERTED).
- `POST /:id/send` — DRAFT→SENT
- `POST /:id/cancel` — batalkan

### C. Goods Receipt — `/purchasing/goods-receipts`
**GET** → `data.data` = array:
```jsonc
{
  "id": "b5d81eca-4a9f-4a0b-b1af-ffa7b89b177b",
  "company_id": "uuid",
  "grn_no": "GRN-20260813-0001",
  "purchase_order_id": "006c4f82-...",
  "supplier_id": "uuid",
  "received_by": "uuid",
  "status": "RECEIVED",
  "received_at": "2026-08-13T10:18:48.670Z",
  "notes": "Barang diterima semua",
  "created_at": "...", "updated_at": "...",
  "items": [{
    "id": "uuid", "goods_receipt_id": "uuid", "part_id": "uuid",
    "part_no": "PN-OLI-5W30", "part_name": "Oli Mesin 5W-30 1L",
    "unit": "pcs", "qty_received": 5, "unit_price": "45000.00"
  }],
  "purchase_order": { "id": "uuid", "po_no": "PO-20260813-0001" },
  "supplier": { "id": "uuid", "name": "PT Sumber Part" }
}
```
- `POST /` body: `{ notes?, items: [{ purchase_order_item_id: uuid, qty_received(>=1) }] }` → 201. **Auto stock-in** ke Stock Part (reason=purchase_received).

### Data pendukung
- **Supplier**: GET `/purchasing/suppliers` → `{ id, code, name, contact_person, phone, email }` (dropdown).
- **Part**: GET `/bengkel/stock-parts?search=` → `{ id, part_no, name, unit, purchase_price, stock_qty }` (dropdown + autofill di form item; search server-side).

### Error handling
HTTP status sesuai + `{ success:false, data:null, error:{ message, details:null } }`. Tampilkan `error.message` (misal "Order harus berstatus SUBMITTED untuk approve", "PR tidak ditemukan", "Stok tidak cukup").

---

## DESAIN UI/UX — prinsip wajib

### Gaya visual
- **Kanban/Board untuk status** (bukan hanya tabel): kolom per status PR (`DRAFT | SUBMITTED | APPROVED | REJECTED`) dengan card per PR — drag atau tombol aksi. Ini jauh lebih mudah dipahami untuk alur approval.
- **Stepper/timeline** di halaman detail: visualkan `PR → PO → GRN` sebagai satu pipeline horizontal, tandai posisi saat ini, dan tautkan antar dokumen (dari PO bisa buka PR asal, dari GRN bisa buka PO).
- **Badge status** berwarna konsisten (hijau=selesai, amber=menunggu, biru=aktif, merah=batal/ditolak) + ikon.
- **Nilai uang** format Rupiah (Intl.NumberFormat id-ID); `unit_price`/`unit_price_estimate` string → `Number()` dulu.
- **Empty state** yang ramah ("Belum ada purchase request. Mulai dengan membuat PR.") + CTA.
- **Loading skeleton** per section; error per section tidak menggagalkan halaman.

### Detail tiap halaman

**1. Halaman Purchase Request** (list = Kanban + opsi tabel)
- Header: judul, tombol **"+ Buat PR"**.
- Kanban board 4 kolom (DRAFT / SUBMITTED / APPROVED / REJECTED+CANCELLED) — card menampilkan: `pr_no`, nama supplier, jumlah item (badge), total estimasi, `created_at` (format relatif "2 jam lalu"), badge status.
- Klik card → **detail drawer/halaman**: header pr_no + status, info supplier, tabel items (part_no, part_name, unit, qty, unit_price_estimate, subtotal), total, catatan, **tombol aksi kontekstual** (Submit bila DRAFT; Approve/Reject bila SUBMITTED & user punya akses; Cancel bila belum CONVERTED).
- **Form Buat/Edit PR**: dropdown supplier + **list item dinamis** (tambah baris: pilih part dari dropdown searchable `/bengkel/stock-parts` → autofill part_no/name/unit/estimate; atau isi manual), qty, price, hapus baris; live total estimasi. Validasi: minimal 1 item.
- Untuk user pimpinan: **lencana/panel "Perlu Persetujuan"** menampilkan PR SUBMITTED yang harus di-approve (quick approve/reject dari list).

**2. Halaman Purchase Order**
- **List**: tabel/kanban PO (DRAFT / SENT / RECEIVED / CANCELLED) — `po_no`, supplier, jumlah item, total, `order_date`, badge status, sumber (badge "Dari PR-xxx" atau "Manual").
- **Detail**: stepper pipeline `PR → PO → GRN`; header po_no + supplier + tanggal order/expected; tabel items (part_no, name, qty, **qty_received progress** (mis. "3/5"), unit_price, subtotal); total; tombol aksi: **Send** (bila DRAFT), **Terima Barang →** (bila SENT) yang membuka wizard GRN; Cancel.
- **Form Buat PO** (dengan 2 mode):
  - **Mode "Dari PR"**: dropdown PR yang `APPROVED` (dari `/purchasing/purchase-requests?status=APPROVED`) → items ter-load otomatis (readonly, hanya bisa sesuaikan qty/price bila diizinkan).
  - **Mode "Manual"**: dropdown supplier + item dinamis (sama seperti PR, dengan `unit_price` final).
- Tampilkan peringatan bila PO punya item dengan `qty_received < qty` (status PARTIALLY_RECEIVED) — "Masih ada 2 item belum diterima".

**3. Halaman Goods Receipt**
- **List**: tabel GRN — `grn_no`, `purchase_order.po_no`, supplier, jumlah item, `received_at`, badge RECEIVED, tombol lihat detail.
- **Detail**: menampilkan header + tabel items (`part_name`, `qty_received`, `unit_price`, subtotal) + note "Barang otomatis masuk ke stok part".
- **Wizard Buat GRN** (langkah demi langkah, dari PO yang SENT/PARTIALLY_RECEIVED):
  - Step 1: pilih PO (dropdown PO `SENT`, tampilkan sisa terima per item).
  - Step 2: form per item — input `qty_received` (default = sisa, tombol "+Terima semua"), validasi ≤ sisa.
  - Step 3: catatan + ringkasan → submit.
  - **Konfirmasi sukses** yang jelas: "Barang diterima — stok part bertambah." (link ke detail GRN).

### Navigasi & akses
- Menu "Stok & Pembelian" → PR, Approval Pembelian, Invoice Supplier, Supplier (sudah ada di struktur menu).
- Halaman **Approval Pembelian** (opsional) = shortcut ke panel "Perlu Persetujuan" (PR SUBMITTED).

---

## Stack yang disarankan
Next.js + TypeScript, shadcn/ui, TailwindCSS, toaster. React Query (key `['purchase-requests']`, `['purchase-orders']`, `['goods-receipts']`, invalidate berantai: buat GRN → invalidate PO + stock-parts). API client: `const json = await res.json(); if (!res.ok) throw new Error(json.error.message); return json.data.data`.

---

## Definisi "Done"
1. Alur **PR → PO → GRN** berfungsi end-to-end: buat PR → submit → approve (pimpinan) → buat PO dari PR → send → terima barang (GRN) → **stok part bertambah otomatis**.
2. UI memakai **kanban/board** untuk PR, **stepper pipeline** `PR→PO→GRN` di detail, badge status berwarna, format Rupiah.
3. Wizard GRN multi-langkah dengan validasi qty ≤ sisa PO.
4. Form item memakai dropdown **searchable** part yang autofill, plus opsi input manual.
5. Invalidate data berantai (GRN → PO → stok) sehingga semua tampilan sinkron.
6. Error backend tampil sebagai toast; empty state & loading skeleton di tiap list.
