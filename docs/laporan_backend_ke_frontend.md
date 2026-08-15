# LAPORAN BACKEND → FRONTEND
## Fitur Terbaru: Logo Perusahaan + Akses Role & Permission

> Dokumen ini menjelaskan fitur backend yang BARU selesai, supaya tim frontend bisa
> mengintegrasikan menu **Manajemen Anak Perusahaan (Company)** dan **Stok & Pembelian**
> dengan benar. Semua endpoint sudah diverifikasi dengan data riil.

---

## 1. FITUR BARU: Upload Logo / Foto Perusahaan

### 1.1 Alur Upload (3 langkah, sama seperti foto profil)

```
1. POST /organization/companies/:id/logo/presign   → dapatkan presignedUrl
2. PUT  file LANGSUNG ke presignedUrl (MinIO)      → file terupload ke object storage
3. POST /organization/companies/:id/logo/:fileId/confirm → verifikasi + aktifkan logo
```

Frontend TIDAK perlu upload ke server kita — langsung PUT ke URL MinIO yang diberikan.

### 1.2 Endpoint Detail

**a. `POST /organization/companies/:id/logo/presign`**
- Body: `{ "filename": "logo.png", "content_type": "image/png" }`
- Content-type diizinkan: `image/jpeg`, `image/png`, `image/webp` (selain itu → 415)
- Maks ukuran: **2 MB** (diverifikasi server-side saat confirm)
- Response 201:
```json
{
  "success": true,
  "data": {
    "fileUploadId": "uuid",
    "objectKey": "companies/{company_id}/company_logo/{company_id}/{uuid8}-logo.png",
    "presignedUrl": "https://...?...X-Amz-Signature=...",
    "expiresInSeconds": 600,
    "maxSizeBytes": 2097152,
    "allowedContentTypes": ["image/jpeg", "image/png", "image/webp"]
  }
}
```

**b. `POST /organization/companies/:id/logo/:fileId/confirm`**
- `fileId` = `fileUploadId` dari langkah presign
- Verifikasi HeadObject MinIO (size ≤ 2MB + content-type whitelist)
- Sukses → simpan `logo_url` di tabel company, **logo lama otomatis di-nonaktifkan (superseded)** lalu dibersihkan job cleanup
- Response 200:
```json
{
  "success": true,
  "data": { "logo_url": "companies/{company_id}/company_logo/{company_id}/{uuid8}-logo.png" }
}
```

**c. `GET /organization/companies/:id/logo/url`**
- Ambil presigned URL gambar untuk di-render `<img src>`
- Kalau belum ada logo → `{ "data": { "url": null } }`
- Response 200:
```json
{
  "success": true,
  "data": { "url": "https://...?X-Amz-Expires=1800&X-Amz-Signature=..." }
}
```

**d. `DELETE /organization/companies/:id/logo`** (opsional)
- Hapus logo → `{ "data": { "logo_url": null } }`

### 1.3 Perubahan Response Company (WAJIB DIPAKAI)

Semua response yang mengembalikan Company (list, detail, create, update) kini
menyertakan kolom **`logo_url`**:

```json
{
  "id": "ad3638e8-9fc7-435b-b373-f2601387625d",
  "name": "PT Tambang Emas Nusantara",
  "code": "TEN",
  "type": "tambang",
  "address": "Jl. Bima No.3",
  "is_active": true,
  "logo_url": "companies/.../company_logo/.../abc12345-logo.png",
  "holding_id": "uuid",
  "created_at": "...",
  "updated_at": "...",
  "holding": { "id": "uuid", "name": "PT Bima Empire", "code": "BE" },
  "units": []
}
```

> **Penting untuk frontend:** `logo_url` di response adalah **object key**, BUKAN URL
> yang bisa langsung dirender. Untuk menampilkan gambar, panggil
> `GET /organization/companies/:id/logo/url` → ambil `data.url`.

### 1.4 Akses (Guard)

Semua endpoint logo: **scope `company`+** + role **`COMPANY_ADMIN_ROLES`**
(`superadmin`, `pimpinan_anak_perusahaan`).
- **Holding (superadmin)** → bisa akses logo SEMUA company
- **Pimpinan anak perusahaan** → hanya company miliknya sendiri (lainnya → 403)

| Akses | Company sendiri | Company lain |
|-------|:---:|:---:|
| superadmin (holding) | ✅ | ✅ |
| pimpinan_anak_perusahaan | ✅ | ❌ 403 |
| role lain (mekanik, packman, dsb.) | ❌ 403 | ❌ 403 |

---

## 2. FITUR: Refactor Guard → Permission-Based (Supplier & Invoice Supplier)

Modul **Supplier** dan **Invoice Supplier** sekarang memakai **permission-based guard**
(cek permission di DB), bukan hanya role. Hasilnya kontrol yang lebih presisi.

### 2.1 Matriks Akses

| Resource | `packman` | `pimpinan_anak_perusahaan` | `superadmin` | `pimpinan_holding` | `finance` |
|----------|:---:|:---:|:---:|:---:|:---:|
| **Supplier** (CRUD) | ✅ penuh | ✅ penuh | ✅ penuh | 🔍 read-only | ❌ |
| **Supplier Price** (CRUD) | ✅ penuh | ✅ penuh | ✅ penuh | 🔍 read-only | ❌ |
| **Invoice Supplier** list/detail | ✅ | ✅ | ✅ | 🔍 read-only | ✅ |
| **Invoice Supplier** create | ✅ | ✅ | ✅ | ❌ | ❌ |
| **Invoice Supplier** upload bukti transfer | ❌ | ✅ | ✅ | ❌ | ✅ |

### 2.2 Perilaku khusus pimpinan_holding (READ-ONLY)

- Bisa **melihat** supplier, harga, & invoice supplier **lintas company** (semua anak perusahaan)
- TIDAK bisa create/update/delete (403)
- Data di-list tanpa filter company (scope holding = global)

### 2.3 Permission baru yang ditambahkan

| Permission | Kegunaan |
|------------|----------|
| `supplier.delete(own)` | Hapus/nonaktifkan supplier |
| `supplier_price.delete(own)` | Hapus/nonaktifkan harga supplier |
| `invoice_supplier.create(own)` | Buat invoice supplier |
| `invoice_supplier.update(own)` | Upload bukti transfer invoice |

---

## 3. FITUR: Akses Penuh "Stok & Pembelian" untuk Pimpinan Anak Perusahaan

`pimpinan_anak_perusahaan` (demo: `agus@gmail.com`) kini memiliki akses **penuh**
ke seluruh menu Stok & Pembelian:

| Menu | Permission |
|------|-----------|
| **Stock Part** | create, read(company), update, stock_in, stock_out |
| **Supplier** | create, read(company), update, delete |
| **Supplier Price** | create, read, update, delete |
| **Purchase Request** | create, read(unit), update, approve |
| **Purchase Order** | create, read(unit), send |
| **Goods Receipt** | create, read(unit) |
| **Invoice Supplier** | create, read(unit), update (upload bukti) |

---

## 4. Perbaikan Bug Konsistensi Scope (PENTING)

**Bug yang diperbaiki:** `getScopeFromRoleLevel` di `auth.service.ts` memetakan
level 9 (`pimpinan_holding`) → scope `company`. Akibatnya JWT holding ber-scope
`company` sehingga tidak bisa memanfaatkan akses global holding.

**Fix:** level **≥ 9 → scope `holding`** (konsisten dengan `role.service.ts`).

> Dampak untuk frontend: setelah login ulang, response `/identity/auth/me` untuk
> `pimpinan_holding` (direktur@gmail.com) kini benar-benar ber-scope **`holding`**.
> Frontend bisa memakai `roles[].scope === 'holding'` untuk menampilkan menu global.

---

## 5. Akun Demo (semua password: `password123`)

| Email | Role | Cakupan |
|-------|------|---------|
| `superadmin@gmail.com` | Super Admin (P@55w0rd) | holding — akses semua |
| `direktur@gmail.com` | Pimpinan Holding | holding — read-only purchasing |
| `agus@gmail.com` | Pimpinan Anak Perusahaan | company — akses penuh stok & pembelian |
| `packman@gmail.com` | Packman | company — operasional purchasing penuh |
| `finance@gmail.com` | Finance | company — invoice supplier + upload bukti |
| `sa@gmail.com` | Service Advisor | unit |
| `mekanik@gmail.com` | Mekanik | unit |

---

## 6. Verifikasi yang Sudah Dilakukan (test manual)

- ✅ presign → PUT MinIO → confirm → `logo_url` terisi
- ✅ `GET logo/url` menghasilkan presigned URL yang bisa dibuka browser
- ✅ Response `GET /organization/companies` menyertakan `logo_url`
- ✅ Ganti logo → file lama ber-status `superseded` (di-cleanup job)
- ✅ Content-type invalid (`application/pdf`) → 415
- ✅ pimpinan_anak_perusahaan akses company lain → 403
- ✅ holding read-only: list supplier/invoice OK, create/update/delete → 403
- ✅ mekanik akses supplier → 403

---

## 7. Catatan Implementasi Frontend

1. **Gambar logo**: selalu render lewat `GET .../logo/url`, bukan langsung pakai `logo_url` dari response list (itu object key).
2. **Upload logo**: ikuti alur presign → PUT → confirm; gunakan `presignedUrl` untuk `PUT` dengan `Content-Type` yang sama.
3. **Format Rupiah**: `unit_price` di price list bertipe `number`; `old_price`/`new_price` di history bertipe `string` → pakai `Number()`.
4. **Response wrapper**: selalu `{ success, data, error }`, payload di `data.data`; saat `!res.ok` tampilkan `error.message`.
5. **Guard frontend**: tampilkan menu/sembunyikan tombol berdasarkan permission dari `/identity/auth/me` (`permissions[]`), bukan hardcode role.