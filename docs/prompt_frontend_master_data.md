# Frontend: Pengaturan — Master Data (Job Position) & Manajemen Anak Perusahaan

Buatlah 2 halaman di menu **Pengaturan** dengan **UI/UX yang menarik dan mudah dipahami**:

1. **Master Data** (`/settings/master-data`) — kelola **Jabatan (Job Position)** sebagai struktur organisasi.
2. **Manajemen Anak Perusahaan** (`/settings/companies`) — kelola **Company** (unit bisnis) di bawah **Holding**.

Akses: halaman ini untuk **admin holding** (superadmin / pimpinan_holding / `scope=holding`). Role lain melihat pesan "Tidak punya akses".

Semua response dibungkus `{ success, data, error }` — payload di `data.data`. Saat `!res.ok`, tampilkan `error.message` sebagai toast.

---

## ENDPOINT REFERENSI (sudah diverifikasi dengan data riil)

### A. Job Position (Master Data) — `/organization/job-positions`
Guard: `scope=holding`, role admin holding.

**GET /organization/job-positions?company_id=** → `data.data` = array:
```jsonc
{
  "id": "c8f6e148-c46e-47b1-910b-c90f3481c8dc",
  "company_id": "392862cc-...",
  "name": "Kepala Bengkel Pusat",
  "code": "KBP",
  "department": "Workshop",
  "level": 1,                  // 0–10, untuk hierarki approval
  "parent_id": null,           // atasan langsung
  "description": "Memimpin seluruh operasional bengkel",
  "is_active": true,
  "created_at": "...", "updated_at": "...",
  "parent": { "id": "uuid", "name": "..." } | null,   // objek atasan (bila ada)
  "subordinates": [ ... ],     // bawahan langsung
  "children": [ ... ]          // alias subordinates (tree)
}
```

**GET /organization/job-positions/hierarchy?company_id=** → `data.data` = array **root nodes**, tiap node punya `children[]` bertingkat (pohon organisasi). Node = objek job position biasa + `parent`/`subordinates`/`children`.

- `POST /` body: `{ company_id?, name(min2), code(min1 max20) — unik, department?, level?(0–10), parent_id?(uuid|null), description? }` → 201. **Error bila code sudah ada** (Conflict "Code already exists").
- `PUT /:id` body (optional): `{ name?, code?, department?, level?, parent_id?(uuid|null), description?, is_active? }`
- `DELETE /:id` → 204

### B. Company (Anak Perusahaan) — `/organization/companies`
Guard: `scope=company` + role `COMPANY_ADMIN_ROLES` (holding → semua company; company → hanya company-nya sendiri).

**GET /organization/companies** → `data.data` = array:
```jsonc
{
  "id": "ad3638e8-9fc7-435b-b373-f2601387625d",
  "name": "PT Tambang Emas Nusantara",
  "code": "TEN",
  "type": "tambang",            // bengkel | tambang | air_minum (default bengkel)
  "address": "Jl. Bima No.3",
  "is_active": true,
  "holding_id": "e60485b8-...",
  "created_at": "...", "updated_at": "...",
  "holding": { "id": "uuid", "name": "PT Bima Empire", "code": "BE" },
  "units": []
}
```
- `POST /` body: `{ holding_id: uuid (wajib), name(min2), code(min1 max20) — unik, type?(default 'bengkel'), address? }` → 201. Error bila code sudah ada.
- `PUT /:id` body (optional): `{ name?, code?, type?, address?, is_active? }`
- `DELETE /:id` → 204

### C. Holding (pendukung) — `/organization/holdings`
**GET /organization/holdings** → `data.data` = array holding dengan relasi `companies[]`:
```jsonc
{
  "id": "e60485b8-...",
  "name": "PT Bima Empire",
  "code": "BE",
  "address": "Jl. Bima 1 NTB",
  "phone": "-",
  "is_active": true,
  "created_at": "...", "updated_at": "...",
  "companies": [{ "id": "uuid", "name": "PT Bengkel Mobil Sejahtera", "code": "BMS", "type": "bengkel" }]
}
```
Dipakai untuk dropdown `holding_id` saat buat company + tampilan ringkasan.

### Error handling
HTTP status sesuai + `{ success:false, data:null, error:{ message, details:null } }`. Tampilkan `error.message` (misal "Code already exists", "Job position not found", "Company not found").

---

## DESAIN UI/UX — prinsip wajib

### Halaman 1: Master Data (Job Position)
**Konsep**: tampilkan struktur organisasi sebagai **pohon (tree)** + **tabel** — dua view yang bisa toggle.

- **View 1 — Pohon Organisasi** (default, paling menarik):
  - GET `/hierarchy` → render **tree expandable**: node = card kecil (avatar/ikon inisial + `name` + `code` badge + `department` chip).
  - Animasi expand/collapse halus, connector garis antar node.
  - Klik node → panel detail di samping.
- **View 2 — Tabel**:
  - Kolom: name (+ ikon), code, department, level, parent (name), is_active.
  - Search field + filter department + filter company (`?company_id=`).
- **Detail node** (drawer): info lengkap (name, code, department, level, description, parent, subordinates count), badge is_active, tombol Edit / Nonaktifkan / Hapus.
- **Form Create/Edit**:
  - name (wajib), code (wajib, unik — cek live "Code sudah dipakai"), department (dropdown: Workshop/Finance/HRD/Gudang/Holding/Pimpinan + free text), level (number 0–10 dengan tooltip "untuk hierarki approval"), parent_id (dropdown pohon atasan — tampilkan indentasi), description.
  - Tombol simpan → POST/PUT → invalidate `['job-positions']` & `['job-position-hierarchy']`.
- **Interaksi menarik**: saat set `parent_id`, tampilkan preview mini di form ("di bawah: Kepala Bengkel Pusat").

### Halaman 2: Manajemen Anak Perusahaan
**Konsep**: dashboard holding → anak perusahaan sebagai **kartu visual** + tabel.

- **Header**: info holding utama (GET `/organization/holdings` — nama, code, jumlah company). Visualisasi **holding di tengah, anak perusahaan sebagai kartu mengelilinginya** (atau grid sederhana).
- **Grid kartu company**: tiap kartu menampilkan `name`, `code` (badge), `type` (ikon + warna: bengkel=🔧/biru, tambang=⛏️/amber, air_minum=💧/cyan), `address`, status is_active (badge), jumlah unit (bila `units` ada). Klik kartu → detail.
- **Detail company** (drawer/halaman): info lengkap + link ke holding (`holding.name`) + tombol Edit/Nonaktifkan/Hapus.
- **Tabel alternatif**: code, name, type, holding, address, is_active.
- **Form Create/Edit**:
  - `holding_id` (dropdown dari GET `/organization/holdings`, wajib saat create).
  - name, code (wajib, unik), type (dropdown bengkel/tambang/air_minum), address.
  - Saat edit: checkbox is_active.
- **Peringatan nonaktif**: sebelum nonaktifkan company, tampilkan dialog konfirmasi (kalau punya data, sampaikan konsekuensinya).

### Gaya umum
- **Badge status** berwarna: aktif=hijau, nonaktif=abu-abu.
- **Ikon per type/jabatan** untuk memudahkan pengenalan visual.
- **Loading skeleton** + **empty state** ("Belum ada jabatan. Tambahkan jabatan pertama.") + CTA.
- Semua nilai teks rapi; tanggal diformat lokal.
- Toast sukses setelah mutasi ("Jabatan berhasil dibuat").

---

## Stack yang disarankan
Next.js + TypeScript, shadcn/ui, TailwindCSS, toaster. React Query (key `['job-positions']`, `['job-position-hierarchy']`, `['companies']`, `['holdings']`, invalidate setelah mutasi). Tree render: komponen rekursif sederhana (boleh pakai library tree bila membantu). API client: `const json = await res.json(); if (!res.ok) throw new Error(json.error.message); return json.data.data`.

---

## Definisi "Done"
1. Halaman Master Data: toggle **pohon organisasi** (dari `/hierarchy`) ↔ **tabel**; CRUD job position dengan validasi code unik & preview parent.
2. Halaman Anak Perusahaan: **kartu company** dengan ikon type + info holding; CRUD company (create wajib `holding_id` dari dropdown holdings).
3. Nonaktifkan/delete pakai dialog konfirmasi; toast sukses & error.
4. Empty state, loading skeleton, badge status di kedua halaman.
5. Akses hanya untuk `scope=holding`; role lain menampilkan pesan tidak punya akses.