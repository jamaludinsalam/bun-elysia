# SIGMA ERP — Bengkel API (Bun + Elysia Modular Monolith)

Backend ERP Bengkel menggunakan **Bun**, **ElysiaJS**, **TypeScript**, **TypeORM**, **PostgreSQL**, dan **MinIO (Object Storage)** dengan pendekatan **Modular Monolith Architecture**.

Project ini dirancang menjadi fondasi backend yang:

* Modular dan terstruktur
* Mudah dikembangkan oleh beberapa developer
* Memiliki separation of concerns yang jelas
* Siap dikembangkan dari monolith menjadi microservices apabila diperlukan
* Menggunakan PostgreSQL sebagai database utama
* Menggunakan TypeORM sebagai ORM (migration-ready)
* Menggunakan JWT untuk authentication
* Memiliki RBAC + scope-based authorization
* Memiliki infrastructure layer yang terpisah dari business module
* Menggunakan MinIO (S3-compatible) untuk file upload via **presigned URL** (client → MinIO langsung)

---

## Tech Stack

| Technology                                    | Purpose                                 |
| --------------------------------------------- | --------------------------------------- |
| [Bun](https://bun.sh/)                        | JavaScript runtime & package manager    |
| [ElysiaJS](https://elysiajs.com/)             | Web framework                           |
| [TypeScript](https://www.typescriptlang.org/) | Programming language                    |
| [TypeORM](https://typeorm.io/)                | ORM                                     |
| [PostgreSQL](https://www.postgresql.org/)     | Relational database                     |
| [MinIO](https://min.io/)                      | S3-compatible object storage            |
| JWT (jose)                                    | Authentication                          |
| `@elysia/jwt`                                | JWT integration                         |
| `@elysia/bearer`                             | Bearer token handling                   |
| `@elysiajs/swagger`                          | OpenAPI spec + Swagger UI               |
| Logixlysia                                    | Application logging                     |
| Logestic                                      | Logging utilities                       |
| `elysia-ip`                                   | Client IP extraction                    |

---

# Architecture

Project ini menggunakan pendekatan:

> **Modular Monolith**

Semua module berjalan dalam satu application dan satu deployment unit, tetapi business domain dipisahkan menjadi module yang independen.

```text
                          ┌──────────────────────┐
                          │       Client         │
                          │ Web / Mobile / API   │
                          └──────────┬───────────┘
                                     │
                                     ▼
                          ┌──────────────────────┐
                          │       Elysia         │
                          │    HTTP / Router     │
                          └──────────┬───────────┘
                                     │
          ┌──────────────┬───────────┼──────────────────┬─────────────────┐
          │              │           │                  │                 │
          ▼              ▼           ▼                  ▼                 ▼
   ┌────────────┐  ┌────────────┐ ┌────────────┐  ┌────────────┐  ┌─────────────┐
   │  Identity  │  │Authorization│ │Organization│  │  Bengkel   │  │  Purchasing │
   │   Module   │  │   Module   │ │   Module   │  │   Module   │  │   Module    │
   └──────┬─────┘  └──────┬─────┘ └──────┬─────┘  └──────┬─────┘  └──────┬──────┘
          │               │             │             │               │
          └───────────────┴─────────────┼─────────────┴───────────────┘
                                        │
                                        ▼
                          ┌──────────────────────┐
                          │    Infrastructure    │
                          │  Database / Auth /   │
                          │ Storage / Logger /   │
                          │ Plugins              │
                          └──────────┬───────────┘
                                     │
                         ┌───────────┴───────────┐
                         ▼                       ▼
                  ┌──────────────┐        ┌──────────────┐
                  │  PostgreSQL  │        │    MinIO     │
                  └──────────────┘        └──────────────┘
```

Catatan: `File Upload` adalah **infrastructure-level concern** (modul `file-upload`) yang dipanggil oleh modul bisnis (Employee foto, Invoice Supplier bukti transfer) sehingga logic upload tidak duplikasi.

### Kenapa Modular Monolith?

Project ini sengaja tidak langsung menggunakan microservices.

Modular monolith memberikan:

* Deployment yang sederhana
* Development lebih cepat
* Tidak membutuhkan network communication antar service
* Transaction database lebih sederhana
* Debugging lebih mudah
* Tetap memiliki batas domain yang jelas

Apabila suatu module nantinya berkembang sangat besar, module tersebut dapat diekstrak menjadi service terpisah.

Contohnya:

```text
Current:

Backend
├── Identity
├── Authorization
├── Organization
├── Bengkel
└── Purchasing


Future:

Identity Service
Authorization Service
Organization Service
Bengkel Service
Purchasing Service
```

---

# Project Structure

```text
src/
│
├── config/
│   ├── environtment.constant.ts
│   └── server-logger.ts
│
├── infrastructure/
│   │
│   ├── database/
│   │   ├── migrations/
│   │   │   └── 1736000000000-create-file-uploads.ts
│   │   └── typeorm/
│   │       └── postgres/
│   │
│   ├── encryption/
│   │   └── field-encryption.service.ts
│   │
│   ├── logger/
│   │   └── logger.ts
│   │
│   ├── storage/
│   │   └── minio/
│   │       └── index.ts          # MinIO client singleton + ensureBucket
│   │
│   └── plugins/
│       ├── auth.guard.ts
│       ├── auth.plugin.ts
│       ├── auth.ts              # daftar role & scope per domain
│       ├── business-error.ts
│       ├── get-client-info.ts
│       ├── health-router.ts
│       └── response.ts
│
├── modules/
│   │
│   ├── identity/
│   │   ├── auth/
│   │   ├── employee/
│   │   ├── user/
│   │   └── identity.module.ts
│   │
│   ├── authorization/
│   │   ├── role/
│   │   └── authorization.module.ts
│   │
│   ├── organization/
│   │   ├── company/
│   │   ├── holding/
│   │   ├── job-position/
│   │   ├── unit/
│   │   └── organization.module.ts
│   │
│   ├── bengkel/
│   │   ├── customer/
│   │   ├── vehicle/
│   │   ├── service-order/
│   │   ├── job-standard/
│   │   ├── stock-part/
│   │   ├── invoice-customer/
│   │   ├── surat-jalan/
│   │   └── bengkel.module.ts
│   │
│   ├── file-upload/
│   │   ├── constants/
│   │   │   └── file-context.ts  # whitelist tipe/ukuran per konteks
│   │   ├── controller/
│   │   ├── entities/
│   │   ├── jobs/
│   │   │   └── file-upload-cleanup.job.ts
│   │   ├── service/
│   │   └── file-upload.module.ts
│   │
│   ├── purchasing/
│   │   ├── invoice-supplier/
│   │   ├── supplier/
│   │   └── purchasing.module.ts
│   │
└── index.ts
```

---

# Module Structure

Setiap business domain memiliki module sendiri.

Contoh:

```text
modules/
└── organization/
    │
    ├── organization.module.ts
    │
    ├── company/
    │   ├── controller/
    │   ├── service/
    │   ├── entities/
    │   └── company.module.ts
    │
    ├── unit/
    │   ├── controller/
    │   ├── service/
    │   ├── entities/
    │   └── unit.module.ts
    │
    └── job-position/
        ├── controller/
        ├── service/
        ├── entities/
        └── job-position.module.ts
```

Secara umum:

```text
Feature Module
│
├── Controller
├── Service
├── Entity
└── Module
```

### Controller

Bertanggung jawab terhadap HTTP layer:

* Route
* Request
* Validation
* Response
* HTTP-specific concerns

Controller tidak seharusnya berisi business logic yang kompleks.

### Service

Bertanggung jawab terhadap business logic.

Contoh:

```text
Controller
    ↓
Service
    ↓
Repository / Entity
    ↓
PostgreSQL
```

### Entity

Merepresentasikan database entity menggunakan TypeORM.

### Module

Menggabungkan controller, service, dan dependency yang diperlukan oleh sebuah feature.

---

# Current Modules

## Identity

Mengelola identitas pengguna.

```text
Identity
├── User
├── Employee (termasuk upload foto profile via MinIO)
└── Auth
    └── Refresh Token
```

Contoh tanggung jawab:

* User management
* Employee management (data karyawan + mutasi jabatan + posisi history)
* Employee photo upload (presign → PUT ke MinIO → confirm → GET url → move antar company)
* Authentication
* Access token
* Refresh token

---

## Authorization

Mengelola authorization dan RBAC + scope.

```text
Authorization
└── Role
    ├── Permission
    ├── Role Permission
    └── Company User Role
```

Konsep dasarnya:

```text
User
  │
  ▼
Role
  │
  ▼
Permission
```

Role dapat diberikan kepada user dalam konteks company (melalui `company_user_role`).

Scope akses ditentukan dari **level role** saat login:

| Scope       | Level | Contoh Role                    |
| ----------- | ----- | ------------------------------ |
| `holding`   | ≥ 10  | `superadmin`                   |
| `company`   | ≥ 5   | `pimpinan_anak_perusahaan`     |
| `unit`      | ≥ 4   | `service_advisor_supervisor`, `mekanik_supervisor` |
| `own`       | < 4   | `service_advisor`, `mekanik`   |

Scope dipakai untuk data isolation multi-tenant (misal: file upload — scope `holding` bisa akses file semua company).

---

## Organization

Mengelola struktur organisasi.

```text
Organization
├── Holding
├── Company
├── Unit
└── Job Position
```

Contoh struktur:

```text
Holding
   │
   └── Company
          │
          ├── Unit
          │
          └── Job Position
```

---

## Bengkel

Modul operasional bengkel (company_type = bengkel).

```text
Bengkel
├── Customer (individual & corporate)
├── Vehicle
├── Service Order (work order end-to-end)
├── Job Standard (master pekerjaan + standard_minutes)
├── Stock Part (master part + stock movements)
├── Invoice Customer (tagihan dari order CLOSED, diskon + PPN)
└── Surat Jalan (serah terima kendaraan saat lunas)
```

### Alur Service Order

```text
DRAFT → CHECKLIST → ESTIMATED → APPROVED → IN_PROGRESS → DONE → CLOSED | CANCELLED

1. Create (Intake)              — SA
2. Add Checklist                — Mekanik/SA (WORKSHOP)
3. Add/Update/Delete Items      — Mekanik/SA (WORKSHOP)
4. Submit Estimate              — SA
5. Approve Estimate             — SA (self-approval diperbolehkan, ditandai is_self_approved)
6. Customer Approve             — SA  (→ IN_PROGRESS)
7. Start Work (clock-in)        — Mekanik
8. Complete Work (clock-out)    — Mekanik (hitung actual_minutes & efficiency)
9. Close Order                  — SA  (→ CLOSED)
10. Terima Pembayaran           — SA  (→ PAID / PARTIAL)
11. Handover ke Finance         — SA  (→ PENDING_RECONCILIATION)
12. Rekonsiliasi Finance        — Finance (→ RECONCILED)
```

### Efficiency Mekanik

```text
total_standard_minutes (dari job_standards) / actual_minutes (clock-in → clock-out)
```

Rasio ini dipakai supaya performa mekanik fair dibandingkan antar work order dengan skala berbeda.

### Stock Part

```text
stock-in / stock-out  →  update stock_qty + audit trail di stock_movements
                        (before_qty, after_qty, reason, reference, created_by)
```

Fitur: search, filter `low_stock` (stock_qty <= min_stock), history movements per part.

---

## File Upload (MinIO — Presigned URL)

Modul generik upload file. File **tidak melewati backend** — client meng-upload langsung ke MinIO.

```text
1. POST /uploads/presign          → { fileUploadId, objectKey, presignedUrl, maxSizeBytes }
2. PUT file LANGSUNG ke presignedUrl (MinIO)
3. POST /uploads/:id/confirm       → verifikasi HeadObject, status → active
4. GET /uploads/:id/url            → presigned GET URL (expire 30 menit)
```

Konfigurasi konteks (whitelist) di `src/modules/file-upload/constants/file-context.ts`:

| Konteks            | Folder      | Tipe yang diizinkan                    | Maks Ukuran |
| ------------------ | ----------- | -------------------------------------- | ----------- |
| `user_profile`     | `profiles/` | `image/jpeg`, `image/png`              | 2 MB        |
| `employee_photo`   | `profiles/` | `image/jpeg`, `image/png`              | 2 MB        |
| `invoice_supplier` | `invoices/` | `application/pdf`, `image/jpeg`, `image/png` | 10 MB  |
| `payment_proof`    | `payments/` | `image/jpeg`, `image/png`              | 5 MB        |

Object key:

```text
{folder}/{company_id}/{uploadable_type}/{uploadable_id}/{uuid8}-{nama_file}
```

Ukuran file divalidasi **server-side saat confirm** (HeadObject/statObject) karena `presignedPutObject` tidak mendukung `content-length-range`.

Modul ini dipakai oleh: Employee (foto profile), Invoice Supplier (bukti transfer). Tambahkan konteks baru cukup dengan menambah entry di `file-context.ts`.

---

## Purchasing

Modul contoh integrasi file-upload.

```text
Purchasing
├── Supplier (master + daftar harga + riwayat harga)
└── Invoice Supplier
    └── Payment Proof (bukti transfer, konteks payment_proof)
```

* Role `packman` membuat invoice supplier.
* Role `finance` upload & confirm bukti transfer (presign → PUT → confirm).
* `packman` + `finance` dapat melihat list bukti transfer + presigned GET URL.

---

# Infrastructure

`infrastructure` berisi komponen teknis yang digunakan oleh berbagai module.

Infrastructure **bukan business domain**.

Contohnya:

```text
infrastructure/
├── database/
├── encryption/
├── logger/
├── storage/
└── plugins/
```

### Database

Konfigurasi TypeORM dan PostgreSQL, plus direktori `migrations/` untuk production schema management.

### Encryption

Digunakan untuk kebutuhan encryption pada field tertentu (contoh: data karyawan).

### Logger

Centralized application logging.

### Storage

MinIO client singleton (`src/infrastructure/storage/minio/index.ts`). Bucket di-ensure saat boot (best-effort, tidak crash kalau MinIO belum reachable).

### Plugins

Berisi Elysia plugins yang bersifat cross-cutting concern.

Contoh:

* Authentication (`auth.plugin.ts` → derive user ke context)
* Authorization guard (`auth.guard.ts`) + daftar role/scope (`auth.ts`)
* Response formatter (`response.ts` → membungkus `{ success, data, error }`)
* Error handling (`business-error.ts`)
* Health check (`health-router.ts`)
* Client information (`get-client-info.ts`)

---

# Application Bootstrap

Entry point application berada di:

```text
src/index.ts
```

Application melakukan beberapa initialization:

```text
1. Load environment
2. Initialize PostgreSQL
3. Register response plugin
4. Register logger
5. Register Swagger / OpenAPI
6. Register authentication
7. Register infrastructure routes
8. Register business modules
9. Ensure MinIO bucket
10. Start HTTP server
```

Contoh module registration:

```typescript
const app = new Elysia()
  .decorate('database', dataSource)
  .use(responsePlugin())
  .use(logixlysiaIns)
  .use(swagger({ path: '/openapi', ... }))
  .use(authPlugin)
  .use(healthRouter)
  .use(authorizationModule)
  .use(organizationModule)
  .use(identityModule)
  .use(bengkelModule)
  .use(fileUploadModule)
  .use(purchasingModule)
  .listen(APP_PORT)
```

---

# API Documentation (OpenAPI / Swagger)

API didokumentasikan otomatis dari definisi route Elysia:

* **Swagger UI**: `http://localhost:3002/docs`
* **OpenAPI JSON**: `http://localhost:3002/openapi/json`

Semua endpoint dilindungi JWT Bearer secara default — klik **Authorize** dan isi token dari `POST /identity/auth/login`. Route publik (health, auth) di-override dengan `security: []`.

---

# Database

Database menggunakan:

```text
PostgreSQL
     │
     ▼
 TypeORM
     │
     ▼
Entities
```

Database connection berada di:

```text
src/infrastructure/database/typeorm/postgres/
```

Entity didaftarkan pada TypeORM DataSource.

Contoh:

```typescript
entities: [
  UserEntity,
  RefreshTokenEntity,
  EmployeeEntity,
  EmployeePositionHistoryEntity,

  RoleEntity,
  RolePermissionEntity,
  CompanyUserRoleEntity,
  PermissionEntity,

  CompanyEntity,
  UnitEntity,
  HoldingEntity,
  JobPositionEntity,

  CustomerEntity,
  VehicleEntity,
  ServiceOrderEntity,
  ServiceOrderItemEntity,
  ChecklistItemEntity,
  JobStandardEntity,
  PartEntity,
  StockMovementEntity,
  InvoiceCustomerEntity,
  SuratJalanEntity,

  FileUploadEntity,
  InvoiceSupplierEntity,
  SupplierEntity,
  SupplierPriceListEntity,
  SupplierPriceHistoryEntity,
]
```

Untuk production, schema di-manage lewat migration (`src/infrastructure/database/migrations/`).

---

# Environment Configuration

Buat file:

```text
.env
```

Contoh:

```env
# ─── PostgreSQL ───
DB_NAME=bun_elysia_starter
DB_USER=postgres
DB_PASS=postgres
DB_PORT=5432
DB_HOST=localhost

# ─── JWT (dibaca sebagai ACCESS_TOKEN_SECRET / REFRESH_TOKEN_SECRET) ───
ACCESS_TOKEN_SECRET=change-me
REFRESH_TOKEN_SECRET=change-me

# ─── Field Encryption ───
FIELD_ENCRYPTION_KEY=change-me

# ─── MinIO (Object Storage) ───
MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_USE_SSL=false
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin
MINIO_BUCKET=sigma-files
MINIO_REGION=us-east-1
MINIO_PRESIGNED_PUT_EXPIRES=600
MINIO_PRESIGNED_GET_EXPIRES=1800
MINIO_PENDING_CLEANUP_HOURS=1
```

Semua variabel memiliki default di `src/config/environtment.constant.ts` sehingga aplikasi tetap bisa boot tanpa `.env`.

> Jangan commit `.env` yang berisi credential asli ke repository.

Untuk production, gunakan environment variable dari deployment platform atau secret manager.

---

# Installation

## Prerequisites

Pastikan sudah terinstall:

* Bun
* PostgreSQL
* MinIO (local: jalankan `docker run` atau binary) — opsional saat development, wajib untuk fitur upload
* Git

Install Bun:

```bash
curl -fsSL https://bun.sh/install | bash
```

Verify:

```bash
bun --version
```

Verify PostgreSQL:

```bash
psql --version
```

### Menjalankan MinIO lokal (opsional)

```bash
docker run -d --name minio \
  -p 9000:9000 -p 9001:9001 \
  -e MINIO_ROOT_USER=minioadmin \
  -e MINIO_ROOT_PASSWORD=minioadmin \
  minio/minio server /data --console-address ":9001"
```

Bucket (`sigma-files`) dibuat otomatis oleh aplikasi saat boot.

---

# Clone Repository

```bash
git clone <repository-url>

cd <project-directory>
```

Install dependencies:

```bash
bun install
```

---

# Database Setup

Buat database PostgreSQL:

```sql
CREATE DATABASE bun_elysia_starter;
```

Kemudian sesuaikan konfigurasi:

```env
DB_NAME=bun_elysia_starter
DB_USER=postgres
DB_PASS=postgres
DB_PORT=5432
DB_HOST=localhost
```

Pada development environment, TypeORM saat ini menggunakan:

```typescript
synchronize: environment.env === 'development'
```

Artinya schema database dapat disinkronkan otomatis ketika development.

**Jangan menggunakan `synchronize: true` untuk production.**

Untuk production gunakan migration.

---

# Running Development

## Seed Database (Data Demo)

Sebelum pertama kali menjalankan backend, isi database dengan data demo via seeder:

```bash
bun run seed
```

Seeder bersifat **idempotent** (aman dijalankan berulang kali). Yang di-seed:

* Superadmin global + assign role
* 7 role (superadmin, pimpinan anak perusahaan, supervisor, mekanik, SA, packman) + 46 permission + mapping role → permission
* Holding `PT Bima Empire`, 2 anak perusahaan (Bengkel & Tambang)
* 6 job position untuk PT Bengkel Mobil Sejahtera
* 4 user demo + data employee
* Data master bengkel (customer, vehicle, job standard, stock part)

## Akun Demo

| Role       | Email                    | Password    |
| ---------- | ------------------------ | ----------- |
| superadmin | `superadmin@gmail.com`   | `P@55w0rd`  |
| pimpinan   | `agus@gmail.com`         | `password123` |
| SA         | `sa@gmail.com`           | `password123` |
| mekanik    | `mekanik@gmail.com`      | `password123` |
| packman    | `packman@gmail.com`      | `password123` |

Jalankan development server:

```bash
bun run start:dev
```

---

# Build

Build application:

```bash
bun run build
```

Output:

```text
dist/
└── index.js
```

---

# Production

Jalankan production build:

```bash
bun run start:prod
```

atau:

```bash
NODE_ENV=production bun ./dist/index.js
```

---

# Binary Build

Project juga menyediakan script untuk membuat executable binary:

```bash
bun run build:bin
```

Output:

```text
server
```

Binary tersebut dapat dijalankan secara langsung:

```bash
./server
```

---

# API Health Check

Health check tersedia melalui infrastructure plugin.

Gunakan endpoint health check untuk memastikan application dan infrastructure berjalan dengan baik.

Contoh:

```http
GET /health
```

Response berisi status application, uptime, dan koneksi database.

---

# Authentication Flow

Authentication menggunakan JWT.

Secara umum flow:

```text
Client
  │
  │ Login
  ▼
POST /identity/auth/login
  │
  ▼
Validate User
  │
  ▼
Generate Access Token
  │
  ▼
Generate Refresh Token
  │
  ▼
Client
```

Request berikutnya:

```text
Client
  │
  │ Authorization: Bearer <token>
  ▼
Auth Plugin
  │
  ▼
JWT Validation
  │
  ▼
Auth Guard
  │
  ▼
Protected Module
```

**Refresh token**:

```text
POST /identity/auth/refresh  →  dapat accessToken + refreshToken baru
POST /identity/auth/logout   →  nonaktifkan refresh token (sesi berakhir)
```

---

# Authorization / RBAC

Authorization menggunakan konsep Role-Based Access Control.

Struktur:

```text
User
 │
 └── Company User Role
          │
          ▼
         Role
          │
          ▼
     Role Permission
          │
          ▼
       Permission
```

Dengan struktur tersebut, permission dapat diberikan berdasarkan role dan konteks organization/company.

Role di level tertentu menentukan **scope** akses (holding / company / unit / own) — lihat bagian Authorization di atas.

Contoh role bengkel:

| Role                      | Scope  | Tanggung Jawab Utama                                            |
| ------------------------- | ------ | --------------------------------------------------------------- |
| `superadmin`              | holding | User, master data, company, employee                            |
| `pimpinan_anak_perusahaan`| company | Performa unit, approve pembelian                                |
| `service_advisor`         | own    | Intake, checklist, estimasi, approval, clock in/out, TERIMA PEMBAYARAN |
| `mekanik`                 | own    | Eksekusi servis, checklist, lihat efficiency sendiri            |
| `finance` / `kasir`       | own    | Rekonsiliasi kas, eksekusi transfer supplier                    |
| `packman`                 | own    | Stok part, purchase request, data & harga supplier              |

## Cek Role & Permission User

- `GET /identity/auth/me` — **cek sendiri** (login token aktif). Mengembalikan id, email, company_id, role, scope, **employee aktif** (nama, job title, job position + department, hire_date), daftar `roles[]` (dengan is_primary + company) dan `permissions[]` yang ter-agregat & deduplikasi dari semua role user (resource, action, scope).
- `GET /authorization/roles/users/:userId/access` — **cek user lain** (HOLDING / superadmin). Ringkasan akses lengkap role + permission + employee aktif.

---

# File Upload Flow (Presigned URL)

Ini cara modul lain mengintegrasikan upload tanpa menulis ulang logic:

```text
Client                            Backend (Elysia)                    MinIO
  │  POST /uploads/presign             │                                 │
  │──────────────────────────────────▶ │  validasi + insert record        │
  │  { presignedUrl, fileUploadId }    │  pending_confirmation            │
  │◀────────────────────────────────── │                                 │
  │                                    │                                 │
  │  PUT file langsung ke presignedUrl │                                 │
  │────────────────────────────────────────────────────────────────────▶ │
  │                                    │                                 │
  │  POST /uploads/:id/confirm         │  statObject (HeadObject)         │
  │──────────────────────────────────▶ │────────────────────────────────▶ │
  │                                    │  cek size & content-type → active│
  │  GET /uploads/:id/url              │                                 │
  │──────────────────────────────────▶ │────────────────────────────────▶ │
  │  { url } (presigned GET, 30 menit) │                                 │
  │◀────────────────────────────────── │                                 │
```

Orphan file (`pending_confirmation` yang tidak pernah di-confirm) dibersihkan oleh job `file-upload-cleanup` (default setelah 1 jam).

---

# Postman Collection

Collection lengkap tersedia di:

```text
postman/elysia-backend-collection.json
```

* Import file ke Postman.
* Atur variabel `URL` (default `http://localhost:3002/`).
* Jalankan **01. Auth → Login** — token tersimpan otomatis ke environment.
* Urutan setup: login → holding → company → unit → job position → role → assign role → **login ulang** → employee → customer → vehicle → service order.
* Folder `15. File Upload` & `16. Purchasing` menunjukkan alur upload presigned URL.

Akun demo:

```text
superadmin : superadmin@gmail.com / P@55w0rd
pimpinan   : agus@gmail.com / password123
SA         : sa@gmail.com / password123
mekanik    : mekanik@gmail.com / password123
packman    : packman@gmail.com / password123
```

---

# Adding a New Module

Untuk menambahkan business domain baru, buat folder di:

```text
src/modules/
```

Contoh module baru:

```text
modules/
└── product/
    ├── product.module.ts
    │
    ├── product/
    │   ├── controller/
    │   ├── service/
    │   └── entities/
```

Atau jika hanya memiliki satu feature:

```text
modules/
└── product/
    ├── controller/
    ├── service/
    ├── entities/
    └── product.module.ts
```

Kemudian register module pada:

```text
src/index.ts
```

Contoh:

```typescript
.use(productModule)
```

---

# Module Dependency Rule

Untuk menjaga modularity, gunakan aturan berikut:

```text
Infrastructure
      ▲
      │
      │
   Modules
      │
      ▼
   Features
```

Business module tidak boleh bergantung langsung kepada module lain tanpa alasan yang jelas.

Contoh yang sebaiknya dihindari:

```text
Product Service
      │
      └──────► User Service
```

Lebih baik gunakan abstraction atau application-level contract apabila dependency antar-domain diperlukan.

**Pengecualian yang dipakai di project ini:** `file-upload` bersifat cross-cutting (infrastructure-level) dan dipanggil langsung oleh modul bisnis (Employee, Invoice Supplier) supaya logic upload tidak diduplikasi.

Tujuannya adalah menjaga agar setiap module memiliki boundary yang jelas.

---

# Recommended Dependency Direction

```text
Controller
    │
    ▼
Service
    │
    ▼
Repository / Data Access
    │
    ▼
Entity
    │
    ▼
PostgreSQL
```

Controller tidak seharusnya langsung mengakses database.

Hindari:

```text
Controller
    │
    └──► Repository
```

Gunakan:

```text
Controller
    │
    ▼
Service
    │
    ▼
Repository
```

---

# Modular Monolith → Microservices

Salah satu tujuan architecture ini adalah memungkinkan module diekstrak menjadi service terpisah apabila diperlukan.

Saat ini:

```text
                 Backend
                    │
   ┌────────────┬───┼───────────┬──────────────┐
   ▼            ▼   ▼           ▼              ▼
Identity  Authorization  Organization  Bengkel  Purchasing
```

Jika suatu saat diperlukan:

```text
                 API Gateway
                      │
        ┌─────────────┼─────────────┐
        ▼             ▼             ▼
 Identity Service  Auth Service  Organization
```

Hal ini dapat dilakukan secara bertahap tanpa harus membangun seluruh system sebagai microservices sejak awal.

---

# Development Principles

## 1. Business Logic Belongs to Services

Controller harus tetap tipis.

```typescript
controller
    ↓
service
    ↓
business logic
```

---

## 2. Infrastructure Is Not Business Domain

Infrastructure berisi technical concerns:

```text
Database
Logger
Encryption
Authentication
HTTP Plugins
Object Storage (MinIO)
```

Sedangkan business logic berada di:

```text
modules/
```

---

## 3. Keep Modules Independent

Module sebaiknya memiliki boundary yang jelas.

```text
Identity
Authorization
Organization
Bengkel
Purchasing
```

Jangan membuat satu module menjadi tempat seluruh business logic.

---

## 4. Avoid God Services

Hindari service yang menangani terlalu banyak domain.

Buruk:

```text
SystemService
├── User
├── Employee
├── Company
├── Role
├── Product
└── Transaction
```

Lebih baik:

```text
UserService
EmployeeService
CompanyService
RoleService
ProductService
TransactionService
```

---

# Production Considerations

Sebelum production deployment, pastikan:

* `NODE_ENV=production`
* Database menggunakan credential yang aman
* JWT secrets menggunakan secret yang kuat
* `synchronize` dinonaktifkan
* Database migration digunakan
* `.env` tidak di-commit
* MinIO di-cluster / high-availability (bila file upload penting)
* Logging production dikonfigurasi
* Connection pool disesuaikan dengan workload
* Health check tersedia
* Error response tidak membocorkan internal information

---

# Available Scripts

| Command              | Description                          |
| -------------------- | ------------------------------------ |
| `bun install`        | Install dependencies                 |
| `bun run seed`       | Seed data demo (idempotent)          |
| `bun run start:dev`  | Development server dengan watch mode |
| `bun run build`      | Build application                    |
| `bun run start:prod` | Run production build                 |
| `bun run build:bin`  | Build standalone executable          |

---

# Project Philosophy

Project ini mengikuti prinsip:

> **Start simple, keep boundaries strong, scale when necessary.**

Tidak semua system membutuhkan microservices.

Dengan Modular Monolith, kita mendapatkan:

```text
Simple Deployment
        +
Clear Module Boundaries
        +
Fast Development
        +
Future Scalability
```

Sehingga architecture dapat berkembang secara bertahap sesuai kebutuhan bisnis dan technical complexity.

---

# License

This project is intended as a backend starter / boilerplate for application development.