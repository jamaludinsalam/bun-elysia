# Elysia App — Backend Architecture

Backend service berbasis **Bun + ElysiaJS + TypeORM + PostgreSQL**, dibangun dengan pola **modular monolith** yang mengadopsi arsitektur ala NestJS (module → controller → service → entity) namun diimplementasikan secara native di ekosistem Bun/Elysia.

---

## 1. Tech Stack

| Layer | Teknologi |
|---|---|
| Runtime | [Bun](https://bun.sh) |
| Framework | [ElysiaJS](https://elysiajs.com) |
| ORM | TypeORM |
| Database | PostgreSQL (`pg`) |
| Auth | JWT (via `jose`), Access + Refresh Token |
| Logging | `logixlysia`, `pino`, `logestic` |
| Compile Target | Standalone binary (`bun build --compile`) |

### Dependencies utama
- `elysia` — HTTP framework
- `typeorm` + `pg` — ORM & PostgreSQL driver
- `jose` — JWT sign/verify
- `reflect-metadata` — dibutuhkan TypeORM untuk decorator metadata
- `logixlysia` / `logestic` / `pino` — logging & request tracing

---

## 2. Prinsip Arsitektur

Project ini mengadopsi pola **Modular Monolith** dengan mapping konsep NestJS ke Elysia:

| Konsep NestJS | Implementasi di Elysia |
|---|---|
| `@Module()` | `xxx.module.ts` — meng-compose controller + service + entities via `new Elysia({ name })` |
| `@Controller()` | `controller/xxx.controller.ts` — mendefinisikan route Elysia |
| `@Injectable()` Service | `service/xxx.service.ts` — business logic murni |
| `@Entity()` | `entities/xxx.entity.ts` — TypeORM entity |
| Guard / Decorator | Elysia **macro** (`requireAuth`, `requireRole`, `requireScope`, `requirePermission`) |
| Global Middleware | Elysia **plugin** (`.use()`), didaftarkan di `index.ts` |
| DI Container | Native Elysia plugin/decorate system (tanpa DI container eksternal) |

Setiap module bersifat **self-contained** — memiliki controller, service, dan entity sendiri, lalu digabungkan (composed) ke root app melalui `index.ts`.

---

## 3. Struktur Folder

```
src/
├── config/
│   └── environtment.constant.ts     # Konfigurasi environment terpusat
│
├── infrastructure/
│   ├── database/
│   │   └── typeorm/postgres/        # DataSource TypeORM + registrasi entities
│   ├── plugins/
│   │   ├── auth.plugin.ts           # Global auth derive + macro guards
│   │   ├── auth.guard.ts            # Helper guard (role/scope) function-based
│   │   ├── business-error.ts        # Custom error class + StatusCode map
│   │   ├── response.ts              # Standardisasi response & error handler global
│   │   └── health-router.ts         # Health check endpoint
│   └── logger/
│       └── logger.ts                # Konfigurasi logixlysia instance
│
├── modules/
│   ├── identity/
│   │   ├── auth/
│   │   │   ├── controller/auth.controller.ts
│   │   │   ├── entities/refresh-token.entity.ts
│   │   │   ├── service/auth.service.ts
│   │   │   ├── service/password.service.ts
│   │   │   └── auth.module.ts
│   │   ├── employee/
│   │   │   ├── entities/ (employee, employee-position-history)
│   │   ├── user/
│   │   │   ├── controller/user.controller.ts
│   │   │   ├── entities/user.entity.ts
│   │   │   ├── service/user.service.ts
│   │   │   └── user.module.ts
│   │   └── identity.module.ts       # Aggregator: auth + employee + user
│   │
│   ├── authorization/
│   │   └── role/
│   │       └── entities/ (role, role-permission, permission, company-user-role)
│   │
│   └── organization/
│       ├── company/
│       ├── holding/
│       ├── job-position/
│       ├── unit/
│       └── organization.module.ts   # Aggregator: company + holding + job-position + unit
│
└── index.ts                          # Entry point — compose seluruh plugin & module
```

---

## 4. Application Bootstrap (`index.ts`)

Urutan composing plugin **penting** dan mengikuti alur berikut:

```
new Elysia()
  → decorate('database', dataSource)     // 1. Inject TypeORM DataSource
  → use(responsePlugin())                // 2. Response wrapper & global error handler
  → use(logixlysiaIns)                   // 3. Request logger
  → use(authPlugin)                      // 4. Auth derive (global, sebelum semua route)
  → use(healthRouter)                    // 5. Health check
  → use(authorizationModule)             // 6. Domain modules
  → use(organizationModule)
  → use(identityModule)
  → listen(APP_PORT)
```

**Catatan desain:**
- `authPlugin` didaftarkan **global** sebelum semua module supaya `user` context (via `.derive()`) tersedia di semua route, meski route tersebut publik (guard-nya baru dicek lewat macro di masing-masing route).
- Startup time diukur (`performance.now()`) dan ditampilkan lewat `logTree()` untuk observability saat development.

---

## 5. Autentikasi & Otorisasi

### 5.1 Alur Auth
- Menggunakan **JWT Access Token + Refresh Token** (`jose` untuk sign/verify, bukan `jsonwebtoken`).
- `authPlugin.derive()` berjalan di setiap request: membaca header `Authorization`, memverifikasi token, lalu meng-inject `user` ke context (`null` jika tidak login/invalid — tidak langsung reject di level plugin).
- Payload token membawa: `sub (userId)`, `email`, `company_id`, `role`, `scope`.

### 5.2 Guard via Macro
Empat macro didefinisikan di `auth.plugin.ts` dan dipakai langsung di level route:

| Macro | Fungsi |
|---|---|
| `requireAuth(true)` | Wajib login (401 jika `user` null) |
| `requireRole([...])` | Wajib memiliki salah satu role tertentu (403) |
| `requireScope('own'\|'unit'\|'company'\|'holding')` | Wajib memiliki scope minimal, memakai hierarki level (`own < unit < company < holding`) |
| `requirePermission(resource, action)` | Cek permission granular (saat ini superadmin bypass, sisanya masih placeholder — **TODO**: query ke `role_permissions`) |

Ada juga versi **function-based guard** (`auth.guard.ts`: `guardAuth`, `guardRole`, `guardScope`) untuk dipakai manual di dalam service/controller di luar mekanisme macro, jika dibutuhkan pengecekan kondisional yang lebih fleksibel.

> ⚠️ Ada duplikasi logic scope-level (`{ own: 1, unit: 2, company: 3, holding: 4 }`) antara `auth.plugin.ts` dan `auth.guard.ts`. Kandidat refactor: pindahkan ke satu shared constant.

---

## 6. Error Handling & Response Standardization

Semua response API mengikuti format seragam lewat `responsePlugin()`:

**Success:**
```json
{ "success": true, "data": { ... }, "error": null }
```

**Error:**
```json
{ "success": false, "data": null, "error": { "message": "...", "details": null } }
```

Ditangani terpusat via:
- `BusinessError` — custom error class dengan `status` (mapping ke `StatusCode` enum: 400–500) untuk error domain/bisnis.
- `.mapResponse()` — otomatis membungkus response sukses ke format standar (skip jika sudah berbentuk `Response` atau sudah sesuai skema).
- `.onError()` — menangani `BusinessError` custom maupun error bawaan Elysia (`NOT_FOUND`, `VALIDATION`, `PARSE`, `INTERNAL_SERVER_ERROR`).

---

## 7. Database Layer (TypeORM)

- Satu `DataSource` terpusat di `infrastructure/database/typeorm/postgres/index.ts`.
- Entity didaftarkan secara **eksplisit** (bukan glob path) — trade-off: lebih verbose saat menambah module baru, tapi lebih predictable untuk `bun build --compile` (menghindari isu dynamic import saat compile ke binary).
- `synchronize: true` hanya aktif di `development` — production wajib pakai migration (`migrations/*.ts`).
- Connection pooling: `poolSize: 10`, `connectionTimeoutMillis: 5000`.

### Entities saat ini
```
Identity        : UserEntity, RefreshTokenEntity, EmployeeEntity, EmployeePositionHistoryEntity
Authorization   : RoleEntity, RolePermissionEntity, CompanyUserRoleEntity, PermissionEntity
Organization    : CompanyEntity, UnitEntity, HoldingEntity, JobPositionEntity
```

---

## 8. Module Map

```
identityModule
 ├── authModule        → /auth/*      (login, refresh, logout, dst.)
 ├── userModule         → /users/*
 └── employeeModule      (entity only, controller belum aktif)

organizationModule
 ├── companyModule
 ├── holdingModule
 ├── unitModule
 └── jobPositionModule

authorizationModule
 └── role, permission, role-permission, company-user-role (entity layer, RBAC + multi-company scoping)
```

Pola scoping `company_id` di JWT payload + entity `CompanyUserRoleEntity` mengindikasikan sistem ini dirancang **multi-tenant per company** dalam satu holding — konsisten dengan kebutuhan sistem grup usaha (multi-subsidiary).

---

## 9. Environment Variables

| Variable | Deskripsi | Default |
|---|---|---|
| `NODE_ENV` | `development` \| `production` | - |
| `APP_PORT` | Port server | `3002` |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASS`, `DB_NAME` | Koneksi PostgreSQL | - |
| `ACCESS_TOKEN_SECRET` | Secret JWT access token | `at_token` |
| `REFRESH_TOKEN_SECRET` | Secret JWT refresh token | `rt_token` |
| `ACCESS_TOKEN_EXP` | Masa berlaku access token | `15m` |
| `REFRESH_TOKEN_EXP` | Masa berlaku refresh token | `12h` |
| `FIELD_ENCRYPTION_KEY` | Key untuk field-level encryption | `fieldEncryptKey` |

> ⚠️ `auth.plugin.ts` membaca `process.env.JWT_ACCESS_SECRET` langsung (bukan lewat `environment.jwt.accessSecret` seperti di `auth.guard.ts`) — potensi **inconsistency bug** jika nama env variable berbeda antara dua tempat ini. Perlu disamakan ke satu sumber (`environment.constant.ts`).

---

## 10. Scripts

| Command | Fungsi |
|---|---|
| `bun run start:dev` | Development mode dengan hot-reload (`--watch`) |
| `bun run build` | Build ke `dist/index.js` (minified, target Bun) |
| `bun run build:bin` | Compile ke **standalone binary** (`server`), dengan `pg`, `typeorm`, `logixlysia`, `logestic` sebagai external dependency |
| `bun run start:prod` | Jalankan hasil build (`dist/index.js`) |

---

## 11. Observability

- **Startup**: `logTree()` menampilkan struktur route & waktu boot saat server pertama kali jalan.
- **Runtime**: `logixlysia` sebagai request logger (method, path, status, response time).
- **Health check**: endpoint tersedia via `healthRouter` untuk keperluan load balancer / container orchestration probe.

---

## 12. Catatan Teknis & Potensi Improvement

- [ ] Samakan sumber JWT secret (`process.env` vs `environment.constant.ts`) agar tidak ada dua source of truth.
- [ ] Implementasi `requirePermission` masih placeholder (hanya superadmin bypass) — perlu query nyata ke `role_permissions`.
- [ ] Duplikasi scope-level map antara `auth.plugin.ts` dan `auth.guard.ts` — pertimbangkan satu shared util.
- [ ] Entity registration di DataSource masih manual/eksplisit — pertimbangkan strategi otomatisasi (script codegen) seiring jumlah module bertambah, karena `path.join` glob tidak dipakai (kemungkinan karena kompatibilitas `bun build --compile`).
- [ ] `employeeModule` belum punya controller aktif — masih entity-only.
