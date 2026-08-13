// scripts/seed-demo-users.ts
// Jalankan: bun run scripts/seed-demo-users.ts
// Membuat user + assign role + employee untuk demo Service Order:
//   1. SA (Service Advisor)   — sa@gmail.com
//   2. Mekanik                — mekanik@gmail.com
// Idempotent: bisa dijalankan berkali-kali tanpa duplikasi.

import 'reflect-metadata'

import dataSource from '../src/infrastructure/database/typeorm/postgres'
import { AuthService } from '../src/modules/identity/auth/service/auth.service'
import { RoleService } from '../src/modules/authorization/role/service/role.service'
import { EmployeeService } from '../src/modules/identity/employee/service/employee.service'
import { UserEntity } from '../src/modules/identity/user/entities/user.entity'
import { EmployeeEntity } from '../src/modules/identity/employee/entities/employee.entity'

// ─── Konfigurasi (sesuai data di DB lokal) ───
const COMPANY_ID = '392862cc-b728-4893-9f3c-8a0f95f1d997' // PT Bengkel Mobil Sejahtera
const HIRE_DATE = new Date('2026-08-13')

const SEED = [
  {
    label: 'Service Advisor',
    email: 'sa@gmail.com',
    password: 'password123',
    phone: '081234000001',
    role_id: 'a230df96-f457-4f51-989a-b291f00f0a7e',
    job_position_id: 'a6f0c2cc-f54e-4454-a877-9af26ddb141b',
    full_name: 'Rina Putri',
    nik: '3273010101010002',
    job_title: 'Service Advisor'
  },
  {
    label: 'Mekanik',
    email: 'mekanik@gmail.com',
    password: 'password123',
    phone: '081234000002',
    role_id: '06691e37-d27a-441e-9b30-d4f16f833fe1',
    job_position_id: '26cc82bc-e410-4493-9ca5-974cdb4884a1',
    full_name: 'Dedi Kurniawan',
    nik: '3273010101010003',
    job_title: 'Mekanik'
  }
]

const authService = new AuthService()
const roleService = new RoleService(dataSource)
const employeeService = new EmployeeService(dataSource)
const userRepo = dataSource.getRepository(UserEntity)
const employeeRepo = dataSource.getRepository(EmployeeEntity)

async function ensureUser(seed: (typeof SEED)[number]): Promise<UserEntity> {
  const existing = await userRepo.findOne({ where: { email: seed.email } })
  if (existing) {
    console.log(`✓ user sudah ada: ${seed.email}`)
    return existing
  }

  const user = await authService.register(seed.email, seed.password, seed.phone)
  console.log(`✓ user dibuat: ${user.email} (${user.id})`)
  return user
}

async function ensureRoleAssignment(userId: string, roleId: string): Promise<void> {
  await roleService.assignRoleToUser({
    company_id: COMPANY_ID,
    user_id: userId,
    role_id: roleId,
    is_primary: true
  })
  console.log(`✓ role ${roleId} di-assign ke user ${userId}`)
}

async function ensureEmployee(seed: (typeof SEED)[number], userId: string): Promise<void> {
  const existing = await employeeRepo.findOne({ where: { user_id: userId } })
  if (existing) {
    console.log(`✓ employee sudah ada: ${existing.full_name} (${existing.id})`)
    return
  }

  const employee = await employeeService.create({
    user_id: userId,
    full_name: seed.full_name,
    nik: seed.nik,
    job_position_id: seed.job_position_id,
    job_title: seed.job_title,
    hire_date: HIRE_DATE
  })
  console.log(`✓ employee dibuat: ${employee.full_name} (${employee.id})`)
}

async function main(): Promise<void> {
  console.log(`Company target: ${COMPANY_ID}\n`)

  for (const seed of SEED) {
    console.log(`── ${seed.label} ──`)
    const user = await ensureUser(seed)
    await ensureRoleAssignment(user.id, seed.role_id)
    await ensureEmployee(seed, user.id)
    console.log('')
  }

  console.log('Selesai. Login sebagai sa@gmail.com atau mekanik@gmail.com untuk demo.')
  await dataSource.destroy()
}

main().catch((e) => {
  console.error('Gagal:', e)
  process.exit(1)
})