# Bun Elysia Modular Monolith Backend

Backend starter menggunakan **Bun**, **ElysiaJS**, **TypeScript**, **TypeORM**, dan **PostgreSQL** dengan pendekatan **Modular Monolith Architecture**.

Project ini dirancang untuk menjadi fondasi backend yang:

* Modular dan terstruktur
* Mudah dikembangkan oleh beberapa developer
* Memiliki separation of concerns yang jelas
* Siap dikembangkan dari monolith menjadi microservices apabila diperlukan
* Menggunakan PostgreSQL sebagai database utama
* Menggunakan TypeORM sebagai ORM
* Menggunakan JWT untuk authentication
* Memiliki RBAC untuk authorization
* Memiliki infrastructure layer yang terpisah dari business module

---

## Tech Stack

| Technology                                    | Purpose                              |
| --------------------------------------------- | ------------------------------------ |
| [Bun](https://bun.sh/)                        | JavaScript runtime & package manager |
| [ElysiaJS](https://elysiajs.com/)             | Web framework                        |
| [TypeScript](https://www.typescriptlang.org/) | Programming language                 |
| [TypeORM](https://typeorm.io/)                | ORM                                  |
| [PostgreSQL](https://www.postgresql.org/)     | Relational database                  |
| JWT                                           | Authentication                       |
| `@elysia/jwt`                                 | JWT integration                      |
| `@elysia/bearer`                              | Bearer token handling                |
| Logixlysia                                    | Application logging                  |
| Logestic                                      | Logging utilities                    |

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
             ┌──────────────────────┼──────────────────────┐
             │                      │                      │
             ▼                      ▼                      ▼
     ┌──────────────┐       ┌──────────────┐       ┌──────────────┐
     │   Identity   │       │ Authorization│       │ Organization │
     │    Module    │       │    Module    │       │    Module    │
     └──────┬───────┘       └──────┬───────┘       └──────┬───────┘
            │                      │                      │
            └──────────────────────┼──────────────────────┘
                                   │
                                   ▼
                         ┌──────────────────────┐
                         │    Infrastructure    │
                         │                      │
                         │ Database / Auth /    │
                         │ Logger / Plugins     │
                         └──────────┬───────────┘
                                    │
                                    ▼
                         ┌──────────────────────┐
                         │     PostgreSQL       │
                         └──────────────────────┘
```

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
└── Organization


Future:

Identity Service
Authorization Service
Organization Service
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
│   │   └── typeorm/
│   │       └── postgres/
│   │
│   ├── encryption/
│   │   └── field-encryption.service.ts
│   │
│   ├── logger/
│   │   └── logger.ts
│   │
│   └── plugins/
│       ├── auth.guard.ts
│       ├── auth.plugin.ts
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
│   └── organization/
│       ├── company/
│       ├── holding/
│       ├── job-position/
│       ├── unit/
│       └── organization.module.ts
│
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
├── Employee
└── Auth
    └── Refresh Token
```

Contoh tanggung jawab:

* User management
* Employee management
* Authentication
* Access token
* Refresh token

---

## Authorization

Mengelola authorization dan RBAC.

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

Role dapat diberikan kepada user dalam konteks company.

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

# Infrastructure

`infrastructure` berisi komponen teknis yang digunakan oleh berbagai module.

Infrastructure **bukan business domain**.

Contohnya:

```text
infrastructure/
├── database/
├── encryption/
├── logger/
└── plugins/
```

### Database

Konfigurasi TypeORM dan PostgreSQL.

### Encryption

Digunakan untuk kebutuhan encryption pada field tertentu.

### Logger

Centralized application logging.

### Plugins

Berisi Elysia plugins yang bersifat cross-cutting concern.

Contoh:

* Authentication
* Authorization guard
* Response formatter
* Error handling
* Health check
* Client information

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
5. Register authentication
6. Register infrastructure routes
7. Register business modules
8. Start HTTP server
```

Contoh module registration:

```typescript
const app = new Elysia()
  .decorate('database', dataSource)
  .use(responsePlugin())
  .use(logixlysiaIns)
  .use(authPlugin)
  .use(healthRouter)
  .use(authorizationModule)
  .use(organizationModule)
  .use(identityModule)
  .listen(APP_PORT)
```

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

  RoleEntity,
  RolePermissionEntity,
  CompanyUserRoleEntity,
  PermissionEntity,

  CompanyEntity,
  UnitEntity,
  HoldingEntity,
  JobPositionEntity,
]
```

---

# Environment Configuration

Buat file:

```text
.env
```

Contoh:

```env
DB_NAME=bun_elysia_starter
DB_USER=postgres
DB_PASS=postgres
DB_PORT=5432
DB_HOST=localhost

JWT_ACCESS_SECRET=change-me
JWT_REFRESH_SECRET=change-me

FIELD_ENCRYPTION_KEY=change-me
```

> Jangan commit `.env` yang berisi credential asli ke repository.

Untuk production, gunakan environment variable dari deployment platform atau secret manager.

---

# Installation

## Prerequisites

Pastikan sudah terinstall:

* Bun
* PostgreSQL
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

Jalankan:

```bash
bun run start:dev
```

Application akan berjalan menggunakan Bun watch mode.

```text
NODE_ENV=development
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

Contoh:

```text
User: John

Company: ABC

Role:
    HR Manager

Permissions:
    employee.read
    employee.create
    employee.update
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
       ┌────────────┼────────────┐
       ▼            ▼            ▼
    Identity   Authorization  Organization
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
* Logging production dikonfigurasi
* Connection pool disesuaikan dengan workload
* Health check tersedia
* Error response tidak membocorkan internal information

---

# Available Scripts

| Command              | Description                          |
| -------------------- | ------------------------------------ |
| `bun install`        | Install dependencies                 |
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
