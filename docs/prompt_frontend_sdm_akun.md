# Frontend: SDM & Akun — Employee, User & Role, Login/Profile (dengan upload foto profil)

Buatlah halaman SDM & manajemen akun untuk aplikasi bengkel yang terhubung ke API berikut. Semua response dibungkus wrapper `{ success, data, error }` — payload aktual di `data.data`. Saat `!res.ok`, tampilkan `error.message` sebagai toast.

## Auth flow
- `POST /identity/auth/login` `{ email, password }` → `data.data.accessToken` (Bearer) + `refreshToken`
- `POST /identity/auth/refresh` (dengan refresh token) → token baru
- `POST /identity/auth/logout` → hapus token
- `GET /identity/auth/me` → `data.data`:
```jsonc
{
  "id": "uuid",
  "email": "superadmin@gmail.com",
  "company_id": "uuid | null",
  "role": "superadmin",
  "scope": "holding",        // "holding" | "company" | "unit" | "own"
  "employee": { "id": null, "full_name": null, "job_title": null, "job_position_name": null,
                "department": null, "hire_date": null, "photo_url": null },
  "roles": [{ "id": "uuid", "name": "superadmin", "display_name": "Super Admin", "level": 10,
              "scope": "holding", "is_primary": true, "company_id": null, "company_name": null }],
  "permissions": [{ "resource": "user", "action": "read", "scope": "holding", "description": "..." }]
}
```

## ENKRIPSI DATA SENSITIF (PENTING)
NIK, NPWP, BPJS, dan nomor rekening di-enkripsi di backend. Response API menampilkannya sebagai field `*_encrypted` (objek `{ciphertext, authTag, iv}`) — **frontend TIDAK boleh menampilkan value ini mentah-mentah**. Tampilkan placeholder "••••" atau biarkan kosong saat read-only, dan saat edit biarkan field kosong supaya backend mempertahankan nilai lama (backend menge-encrypt ulang hanya jika nilai baru dikirim).

---

## FITUR HALAMAN

### 1. Halaman Login & Profile
**Login** (`/login`, PUBLIC_PATH):
- Form email + password, tombol submit → POST login.
- Simpan `accessToken` + `refreshToken` di memory/storage; pasang Bearer di semua request.
- Setelah login, fetch `/identity/auth/me` → arahkan ke halaman sesuai role (superadmin→holding dashboard, dst).

**Profile** (halaman `/settings/profile` atau sidebar):
- Tampilkan dari `/identity/auth/me`: avatar (`employee.photo_url`), nama (`employee.full_name`), email, jabatan (`employee.job_title` / `job_position_name`), department, tanggal gabung (`employee.hire_date`), daftar role + scope (badge).
- **Upload/Edit Foto Profil** (alur lengkap, lihat bagian "Alur Upload Foto" di bawah) — untuk foto milik sendiri.
- Tombol Logout → POST `/identity/auth/logout`, bersihkan token, redirect `/login`.

### 2. Halaman Employee (Data Karyawan) — `/hrm/employees`
**List**:
- GET `/identity/employees` → tabel: avatar (dari `photo_url`), `full_name`, `job_title`, `job_position.name` + department, `hire_date`, `is_active` (badge Aktif/Nonaktif), status `resignation_date` (badge "Resigned" bila terisi).
- Search field (filter name/job_title di client).
- Tombol **"Tambah Karyawan"**.

**Detail** (klik baris / drawer):
- GET `/identity/employees/:id` → informasi lengkap. Field `*_encrypted` **jangan ditampilkan** (ganti "••••"). Tampilkan `bank_name` + `bank_account_holder` saja (tanpa no rekening asli).
- Avatar besar + tombol **Upload/Ganti Foto** (admin holding boleh, pemilik boleh).
- Tombol **Mutasi Jabatan** → PUT `/identity/employees/:id/job-position` body `{ job_position_id: uuid, reason: "promotion"|"demotion"|"mutation", notes? }`.
- **Riwayat Jabatan** → GET `/identity/employees/:id/position-history` (daftar mutasi lama).
- Nonaktifkan (set `is_active` false) bila ada mekanisme.

**Form Create**:
- POST `/identity/employees` body:
  `{ user_id: uuid (wajib — dari dropdown user yang belum punya employee), full_name (min 2), nik (15-16 digit, wajib), npwp?, bpjs_kesehatan?, bpjs_ketenagakerjaan?, bank_name?, bank_account_no?, bank_account_holder?, job_position_id?, job_title?, hire_date: "YYYY-MM-DD" (wajib), resignation_date?: "YYYY-MM-DD" }`
- Dropdown `user_id` dari GET `/identity/users` (pilih user yang email-nya cocok).
- Dropdown `job_position_id` dari GET `/organization/job-positions`.

### 3. Halaman User & Role — `/settings/users`
**List User**:
- GET `/identity/users` → tabel: `email`, `is_active` (badge), `email_verified`, `created_at`.
- Setiap baris: tombol **Lihat Role** → GET `/authorization/roles/users/:userId/roles` (response array assignment: `{ id, company_id, user_id, role_id, is_primary, assigned_at, company:{name}, role:{name, display_name, level} }`).
- Tombol **Assign Role** → POST `/authorization/assign` body `{ company_id?: uuid | null, user_id: uuid, role_id: uuid, is_primary?: boolean }` (dropdown company dari `/organization/companies` — pilih null untuk role holding, dan role dari GET `/authorization/roles`).
- Tombol **Aktif/Nonaktif** → PUT `/identity/users/:id` body `{ is_active: boolean }`.
- Tombol **Lihat Akses** → GET `/authorization/roles/users/:userId/access` (aggregate permission: employee info + roles + permissions list — tampilkan tabel permission).

**Buat User**:
- POST `/identity/users` body `{ email, phone? (min 10), password_hash (min 6) }` → setelah dibuat, wajib assign role (alur di atas) lalu buat Employee-nya.

**Manajemen Role (opsional, admin holding)**:
- GET `/authorization/roles` (list: `{ id, name, display_name, level, is_system, company:{name} }`)
- POST `/authorization/roles` body `{ company_id?, name, display_name, level? }`
- POST `/authorization/roles/:id/permissions` body `{ permission_id: uuid, conditions? }` — dropdown permission dari GET `/authorization/permissions` (`{ id, resource, action, scope, description }`).

---

## ALUR UPLOAD FOTO PROFIL (wajib diterapkan)
Foto disimpan di MinIO via presigned URL. Alur 2 langkah:
1. **Request presign**: POST `/identity/employees/:id/photo/presign` body `{ filename: "avatar.jpg", content_type: "image/jpeg" }` →
   ```jsonc
   { "fileUploadId": "uuid", "objectKey": "profiles/.../employee_photo/.../xxx.jpg",
     "presignedUrl": "http://localhost:9000/sigma-files/...?...", "expiresInSeconds": 600,
     "maxSizeBytes": 2097152, "allowedContentTypes": ["image/jpeg","image/png"] }
   ```
   Akses: admin holding ATAU pemilik foto (employee.user_id === user.id).
2. **Upload ke MinIO**: `PUT <presignedUrl>` dengan `Content-Type` sesuai, body = file (fetch/XHR). Client-side validasi: ukuran ≤ 2MB, tipe ∈ jpeg/png.
3. **Confirm**: POST `/identity/employees/:id/photo/:fileId/confirm` (fileId = `fileUploadId` dari langkah 1) → status record jadi `active`.
4. **Refresh tampilan**: panggil GET `/identity/employees/:id/photo/url` → `{ url }` (atau fetch ulang `/me` / detail employee yang sudah menyertakan `photo_url`).

Akses URL foto (presigned GET) punya expiry (`expiresInSeconds`) — refresh setiap kali render bila perlu.

---

## ENDPOINT REFERENSI LENGKAP

| Method | Path | Catatan |
|--------|------|---------|
| POST | `/identity/auth/login` | `{email, password}` |
| POST | `/identity/auth/refresh` | refresh token |
| POST | `/identity/auth/logout` | logout |
| GET | `/identity/auth/me` | info user + roles + permissions + employee |
| GET | `/identity/users` | list user |
| GET | `/identity/users/:id` | detail user |
| POST | `/identity/users` | `{email, phone?, password_hash}` |
| PUT | `/identity/users/:id` | `{email?, phone?, is_active?}` |
| PUT | `/identity/users/reactivate/:id` | aktifkan user nonaktif |
| DELETE | `/identity/users/:id` | hapus (soft delete) |
| GET | `/identity/employees` | list karyawan + photo_url |
| GET | `/identity/employees/:id` | detail + photo_url + position_histories |
| POST | `/identity/employees` | create (lihat body di atas) |
| PUT | `/identity/employees/:id/job-position` | mutasi jabatan |
| GET | `/identity/employees/:id/position-history` | riwayat jabatan |
| POST | `/identity/employees/:id/photo/presign` | langkah 1 upload |
| POST | `/identity/employees/:id/photo/:fileId/confirm` | langkah 3 confirm |
| GET | `/identity/employees/:id/photo/url` | presigned GET URL |
| POST | `/identity/employees/:id/photo/move` | mutasi foto antar company |
| GET | `/organization/job-positions` | list jabatan |
| GET | `/organization/companies` | list company |
| GET | `/authorization/roles` | list role |
| POST | `/authorization/roles` | create role |
| GET | `/authorization/roles/users/:userId/roles` | assignment role user |
| GET | `/authorization/roles/users/:userId/access` | aggregate akses |
| POST | `/authorization/roles/:id/permissions` | assign permission |
| POST | `/authorization/assign` | assign role ke user |
| GET | `/authorization/permissions` | list permission |

### Error handling
HTTP status sesuai + `{ success:false, data:null, error:{ message, details:null } }`. Tampilkan `error.message` (misal "Forbidden. Hanya admin atau pemilik foto yang bisa upload.", "Employee not found", "Password Salah").

---

## Stack yang disarankan
React + TypeScript + Vite, TailwindCSS, React Query (query key per resource, invalidate setelah mutasi), toaster. API client: `const json = await res.json(); if (!res.ok) throw new Error(json.error.message); return json.data.data`.

---

## Definisi "Done"
1. Login/logout bekerja; profile menampilkan info + foto dari `/me`.
2. **Upload foto profil berfungsi end-to-end**: presign → PUT MinIO → confirm → foto tampil (test dengan admin holding untuk user lain & pemilik untuk dirinya sendiri).
3. List karyawan + create karyawan (dengan dropdown user & job position) berfungsi.
4. List user + lihat role + assign role + lihat akses berfungsi.
5. Field sensitif (`*_encrypted`) TIDAK pernah ditampilkan mentah.
6. Error backend tampil sebagai toast.