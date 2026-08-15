// scripts/seed.ts
// Seeder lengkap — membuat data demo sesuai kondisi saat ini.
// Jalankan: bun run seed   (idempotent: aman dijalankan berkali-kali)
//
// Yang di-seed:
//   - Superadmin  : superadmin@gmail.com / P@55w0rd
//   - 7 role + 65 permission + mapping role_permission
//   - Holding PT Bima Empire, 2 anak perusahaan (Bengkel & Tambang)
//   - 6 job position untuk PT Bengkel Mobil Sejahtera
//   - 4 user demo (pimpinan, SA, mekanik, packman) + data employee
//   - 2 customer, 2 vehicle, 1 job standard, 1 stock part

import 'reflect-metadata'

import dataSource from '../src/infrastructure/database/typeorm/postgres'
import { AuthService } from '../src/modules/identity/auth/service/auth.service'
import { RoleService } from '../src/modules/authorization/role/service/role.service'
import { EmployeeService } from '../src/modules/identity/employee/service/employee.service'
import { UserEntity } from '../src/modules/identity/user/entities/user.entity'
import { EmployeeEntity } from '../src/modules/identity/employee/entities/employee.entity'
import { HoldingEntity } from '../src/modules/organization/holding/entities/holding.entity'
import { CompanyEntity } from '../src/modules/organization/company/entities/company.entity'
import { JobPositionEntity } from '../src/modules/organization/job-position/entities/job-position.entity'
import { CustomerEntity } from '../src/modules/bengkel/customer/entities/customer.entity'
import { VehicleEntity } from '../src/modules/bengkel/vehicle/entities/vehicle.entity'
import { JobStandardEntity } from '../src/modules/bengkel/job-standard/entities/job-standard.entity'
import { PartEntity } from '../src/modules/bengkel/stock-part/entities/part.entity'
import { ChecklistTemplateEntity } from '../src/modules/bengkel/checklist-template/entities/checklist-template.entity'
import { ChecklistTemplateItemEntity } from '../src/modules/bengkel/checklist-template/entities/checklist-template-item.entity'
import { PermissionEntity } from '../src/modules/authorization/role/entities/permission.entity'

const authService = new AuthService()
const roleService = new RoleService(dataSource)
const employeeService = new EmployeeService(dataSource)

const userRepo = dataSource.getRepository(UserEntity)
const employeeRepo = dataSource.getRepository(EmployeeEntity)
const holdingRepo = dataSource.getRepository(HoldingEntity)
const companyRepo = dataSource.getRepository(CompanyEntity)
const jobPosRepo = dataSource.getRepository(JobPositionEntity)
const customerRepo = dataSource.getRepository(CustomerEntity)
const vehicleRepo = dataSource.getRepository(VehicleEntity)
const jobStandardRepo = dataSource.getRepository(JobStandardEntity)
const partRepo = dataSource.getRepository(PartEntity)
const permRepo = dataSource.getRepository(PermissionEntity)
const checklistTemplateRepo = dataSource.getRepository(ChecklistTemplateEntity)
const checklistTemplateItemRepo = dataSource.getRepository(ChecklistTemplateItemEntity)

const HIRE_DATE = new Date('2026-08-13')

// ─── 1. SUPERADMIN (kredensial khusus) ───
const SUPERADMIN = {
  email: 'superadmin@gmail.com',
  password: 'P@55w0rd',
  phone: '081234000000',
  full_name: 'Super Admin',
  nik: '3273010101010000'
}

// ─── 2. ROLE (mengikuti data saat ini) ───
const ROLES: { name: string; display_name: string; level: number; company_scope: 'global' | 'company' }[] = [
  { name: 'superadmin', display_name: 'Super Admin', level: 10, company_scope: 'global' },
  { name: 'pimpinan_holding', display_name: 'Pimpinan Holding', level: 9, company_scope: 'global' },
  { name: 'pimpinan_anak_perusahaan', display_name: 'Pimpinan Anak Perusahaan', level: 5, company_scope: 'company' },
  { name: 'finance', display_name: 'Finance / Kasir', level: 3, company_scope: 'company' },
  { name: 'hrd_staff', display_name: 'HRD Staff', level: 3, company_scope: 'company' },
  { name: 'mekanik_supervisor', display_name: 'Kepala Mekanik', level: 4, company_scope: 'company' },
  { name: 'service_advisor_supervisor', display_name: 'Kepala Service Advisor', level: 4, company_scope: 'company' },
  { name: 'mekanik', display_name: 'Mekanik', level: 3, company_scope: 'company' },
  { name: 'service_advisor', display_name: 'Service Advisor', level: 3, company_scope: 'company' },
  { name: 'packman', display_name: 'Packman (Stok & Purchasing)', level: 3, company_scope: 'company' }
]

// ─── 3. PERMISSION (40, mengikuti data saat ini) ───
const PERMISSIONS: [resource: string, action: string, scope: string, description: string][] = [
  ['checklist', 'approve', 'unit', 'Approve checklist (QC)'],
  ['checklist', 'create', 'own', 'Create vehicle checklist'],
  ['checklist', 'read', 'unit', 'Read all checklists in unit'],
  ['checklist', 'read', 'own', 'Read own checklist'],
  ['checklist', 'update', 'own', 'Update own checklist'],
  ['company', 'create', 'holding', 'Company create'],
  ['company', 'read', 'holding', 'Company read holding'],
  ['dashboard', 'read', 'own', 'Read own dashboard'],
  ['dashboard', 'read', 'holding', 'Dashboard read holding'],
  ['dashboard', 'read', 'company', 'Read company dashboard'],
  ['dashboard', 'read', 'unit', 'Read unit dashboard'],
  ['employee', 'create', 'holding', 'Employee create holding'],
  ['employee', 'read', 'holding', 'Employee read holding'],
  ['estimation', 'approve', 'unit', 'Approve estimation (cross-SA or supervisor)'],
  ['estimation', 'approve', 'own', 'Approve own estimation'],
  ['estimation', 'create', 'own', 'Create estimation'],
  ['estimation', 'read', 'own', 'Read own estimation'],
  ['estimation', 'read', 'unit', 'Read all estimations in unit'],
  ['estimation', 'update', 'own', 'Update own estimation'],
  ['job_position', 'create', 'holding', 'Job Position create holding'],
  ['job_position', 'read', 'holding', 'Job Position read holding'],
  ['permission', 'create', 'holding', 'Permission create holding'],
  ['report', 'read', 'holding', 'Report read holding'],
  ['report', 'read', 'unit', 'Read unit reports'],
  ['report', 'read', 'company', 'Read company reports'],
  ['role', 'assign', 'holding', 'Role assign holding'],
  ['role', 'create', 'holding', 'Role create holding'],
  ['role', 'read', 'holding', 'Role read holding'],
  ['service_order', 'create', 'own', 'Create service order'],
  ['service_order', 'delete', 'own', 'Delete own service order'],
  ['service_order', 'read', 'own', 'Read own service order'],
  ['service_order', 'read', 'unit', 'Read all service orders in unit'],
  ['service_order', 'update', 'own', 'Update own service order'],
  ['user', 'create', 'holding', 'Create user Holding'],
  ['user', 'delete', 'holding', 'Update user Holding'],
  ['user', 'read', 'holding', 'Read user Holding'],
  ['user', 'update', 'holding', 'Update user Holding'],
  ['work_order', 'complete', 'own', 'Complete work order'],
  ['work_order', 'create', 'own', 'Create work order from SO'],
  ['work_order', 'read', 'own', 'Read assigned work order'],
  ['work_order', 'read', 'unit', 'Read all work orders in unit'],
  ['work_order', 'update', 'own', 'Update work order progress'],
  ['stock_part', 'create', 'own', 'Create stock part'],
  ['stock_part', 'read', 'own', 'Read own stock part'],
  ['stock_part', 'read', 'company', 'Read all stock parts in company'],
  ['stock_part', 'update', 'own', 'Update own stock part'],
  ['stock_part', 'stock_in', 'own', 'Stock in (tambah stok)'],
  ['stock_part', 'stock_out', 'own', 'Stock out (kurangi stok)'],
  ['supplier', 'create', 'own', 'Create supplier'],
  ['supplier', 'read', 'own', 'Read own supplier'],
  ['supplier', 'read', 'company', 'Read all suppliers in company'],
  ['supplier', 'update', 'own', 'Update own supplier'],
  ['supplier', 'delete', 'own', 'Delete (nonaktifkan) supplier'],
  ['supplier_price', 'create', 'own', 'Create supplier price list'],
  ['supplier_price', 'read', 'own', 'Read own supplier price list'],
  ['supplier_price', 'update', 'own', 'Update own supplier price list'],
  ['supplier_price', 'delete', 'own', 'Delete (nonaktifkan) supplier price'],
  ['purchase_request', 'create', 'own', 'Create purchase request'],
  ['purchase_request', 'read', 'own', 'Read own purchase request'],
  ['purchase_request', 'read', 'unit', 'Read all purchase requests in unit'],
  ['purchase_request', 'update', 'own', 'Update own purchase request'],
  ['purchase_request', 'approve', 'unit', 'Approve purchase request'],
  ['purchase_order', 'create', 'own', 'Create purchase order'],
  ['purchase_order', 'read', 'own', 'Read own purchase order'],
  ['purchase_order', 'read', 'unit', 'Read all purchase orders in unit'],
  ['purchase_order', 'send', 'own', 'Send purchase order'],
  ['goods_receipt', 'create', 'own', 'Create goods receipt (terima barang)'],
  ['goods_receipt', 'read', 'own', 'Read own goods receipt'],
  ['goods_receipt', 'read', 'unit', 'Read all goods receipts in unit'],
  ['customer', 'read', 'own', 'Read own customer'],
  ['customer', 'read', 'unit', 'Read all customers in unit'],
  ['reminder', 'read', 'own', 'Read own reminder'],
  ['cashflow', 'read', 'holding', 'Read cashflow holding'],
  ['cashflow', 'read', 'company', 'Read cashflow company'],
  ['cashflow', 'read', 'own', 'Read own cashflow'],
  ['reconciliation', 'read', 'own', 'Read daily cash reconciliation'],
  ['payment', 'transfer', 'own', 'Transfer payment'],
  ['attendance', 'read', 'own', 'Read attendance'],
  ['payroll', 'read', 'own', 'Read payroll / slip gaji'],
  ['performance', 'read', 'own', 'Read employee performance'],
  ['employee', 'read', 'own', 'Read own employee'],
  ['employee', 'read', 'company', 'Read all employees in company'],
  ['job_position', 'read', 'own', 'Read own job position'],
  ['report', 'read', 'own', 'Read own reports'],
  ['invoice_supplier', 'read', 'own', 'Read own invoice supplier'],
  ['invoice_supplier', 'read', 'unit', 'Read all invoice suppliers in unit'],
  ['invoice_supplier', 'create', 'own', 'Create invoice supplier'],
  ['invoice_supplier', 'update', 'own', 'Upload bukti transfer invoice supplier']
]

// ─── 4. MAPPING ROLE → PERMISSION (58, mengikuti data saat ini, duplicate dihapus) ───
const ROLE_PERMISSIONS: Record<string, [resource: string, action: string, scope: string][]> = {
  superadmin: [
    ['company', 'create', 'holding'], ['company', 'read', 'holding'], ['dashboard', 'read', 'holding'],
    ['employee', 'create', 'holding'], ['employee', 'read', 'holding'], ['job_position', 'create', 'holding'],
    ['job_position', 'read', 'holding'], ['permission', 'create', 'holding'], ['report', 'read', 'holding'],
    ['role', 'assign', 'holding'], ['role', 'create', 'holding'], ['user', 'create', 'holding'],
    ['user', 'delete', 'holding'], ['user', 'read', 'holding'], ['user', 'update', 'holding'],
    ['customer', 'read', 'unit'], ['reminder', 'read', 'own'], ['cashflow', 'read', 'holding'],
    ['cashflow', 'read', 'company'], ['cashflow', 'read', 'own'], ['reconciliation', 'read', 'own'],
    ['payment', 'transfer', 'own'], ['attendance', 'read', 'own'], ['payroll', 'read', 'own'],
    ['performance', 'read', 'own'], ['role', 'read', 'holding'],
    ['invoice_supplier', 'read', 'own'], ['invoice_supplier', 'read', 'unit'],
    ['invoice_supplier', 'create', 'own'], ['invoice_supplier', 'update', 'own'],
    ['supplier', 'create', 'own'], ['supplier', 'read', 'own'], ['supplier', 'read', 'company'],
    ['supplier', 'update', 'own'], ['supplier', 'delete', 'own'],
    ['supplier_price', 'create', 'own'], ['supplier_price', 'read', 'own'],
    ['supplier_price', 'update', 'own'], ['supplier_price', 'delete', 'own'],
    ['employee', 'read', 'own'], ['employee', 'read', 'company'],
    ['job_position', 'read', 'own'], ['report', 'read', 'own'],
    ['service_order', 'create', 'own'], ['service_order', 'read', 'own'], ['service_order', 'read', 'unit'],
    ['service_order', 'update', 'own'], ['service_order', 'delete', 'own'],
    ['checklist', 'create', 'own'], ['checklist', 'read', 'own'], ['checklist', 'read', 'unit'],
    ['checklist', 'update', 'own'], ['checklist', 'approve', 'unit'],
    ['estimation', 'create', 'own'], ['estimation', 'read', 'own'], ['estimation', 'read', 'unit'],
    ['estimation', 'update', 'own'], ['estimation', 'approve', 'unit'],
    ['work_order', 'create', 'own'], ['work_order', 'read', 'own'], ['work_order', 'read', 'unit'],
    ['work_order', 'update', 'own'], ['work_order', 'complete', 'own']
  ],
  pimpinan_holding: [
    ['company', 'read', 'holding'], ['dashboard', 'read', 'holding'], ['employee', 'read', 'holding'],
    ['job_position', 'read', 'holding'], ['report', 'read', 'holding'], ['user', 'read', 'holding'],
    ['role', 'read', 'holding'], ['cashflow', 'read', 'holding'],
    ['customer', 'read', 'unit'], ['reminder', 'read', 'own'],
    ['service_order', 'read', 'unit'], ['checklist', 'read', 'unit'], ['estimation', 'read', 'unit'],
    ['work_order', 'read', 'unit'],
    ['supplier', 'read', 'company'], ['supplier_price', 'read', 'own'],
    ['invoice_supplier', 'read', 'unit']
  ],
  pimpinan_anak_perusahaan: [
    ['checklist', 'read', 'unit'], ['dashboard', 'read', 'company'], ['estimation', 'read', 'unit'],
    ['report', 'read', 'company'], ['service_order', 'read', 'unit'], ['work_order', 'read', 'unit'],
    ['customer', 'read', 'unit'], ['reminder', 'read', 'own'], ['cashflow', 'read', 'company'],
    ['stock_part', 'create', 'own'], ['stock_part', 'read', 'own'], ['stock_part', 'read', 'company'],
    ['stock_part', 'update', 'own'], ['stock_part', 'stock_in', 'own'], ['stock_part', 'stock_out', 'own'],
    ['supplier', 'create', 'own'], ['supplier', 'read', 'own'], ['supplier', 'read', 'company'],
    ['supplier', 'update', 'own'], ['supplier', 'delete', 'own'],
    ['supplier_price', 'create', 'own'], ['supplier_price', 'read', 'own'],
    ['supplier_price', 'update', 'own'], ['supplier_price', 'delete', 'own'],
    ['purchase_request', 'create', 'own'], ['purchase_request', 'read', 'own'], ['purchase_request', 'read', 'unit'],
    ['purchase_request', 'update', 'own'], ['purchase_request', 'approve', 'unit'],
    ['purchase_order', 'create', 'own'], ['purchase_order', 'read', 'own'], ['purchase_order', 'read', 'unit'],
    ['purchase_order', 'send', 'own'],
    ['goods_receipt', 'create', 'own'], ['goods_receipt', 'read', 'own'], ['goods_receipt', 'read', 'unit'],
    ['invoice_supplier', 'read', 'own'], ['invoice_supplier', 'read', 'unit'],
    ['invoice_supplier', 'create', 'own'], ['invoice_supplier', 'update', 'own'],
    ['service_order', 'create', 'own'], ['service_order', 'read', 'own'], ['service_order', 'read', 'unit'],
    ['service_order', 'update', 'own'], ['service_order', 'delete', 'own'],
    ['checklist', 'create', 'own'], ['checklist', 'read', 'own'], ['checklist', 'read', 'unit'],
    ['checklist', 'update', 'own'], ['checklist', 'approve', 'unit'],
    ['estimation', 'create', 'own'], ['estimation', 'read', 'own'], ['estimation', 'read', 'unit'],
    ['estimation', 'update', 'own'], ['estimation', 'approve', 'unit'],
    ['work_order', 'create', 'own'], ['work_order', 'read', 'own'], ['work_order', 'read', 'unit'],
    ['work_order', 'update', 'own'], ['work_order', 'complete', 'own']
  ],
  mekanik_supervisor: [
    ['checklist', 'create', 'own'], ['checklist', 'approve', 'unit'], ['checklist', 'read', 'unit'],
    ['checklist', 'read', 'own'], ['checklist', 'update', 'own'],
    ['dashboard', 'read', 'unit'],
    ['estimation', 'read', 'unit'], ['work_order', 'create', 'own'], ['work_order', 'read', 'unit'],
    ['work_order', 'read', 'own'], ['work_order', 'update', 'own'], ['work_order', 'complete', 'own'],
    ['service_order', 'read', 'own'], ['service_order', 'read', 'unit']
  ],
  mekanik: [
    ['checklist', 'read', 'own'], ['checklist', 'update', 'own'], ['dashboard', 'read', 'own'],
    ['work_order', 'complete', 'own'], ['work_order', 'read', 'own'], ['work_order', 'update', 'own'],
    ['customer', 'read', 'own'], ['service_order', 'read', 'own']
  ],
  service_advisor_supervisor: [
    ['checklist', 'create', 'own'], ['checklist', 'read', 'own'], ['checklist', 'read', 'unit'],
    ['checklist', 'update', 'own'], ['checklist', 'approve', 'unit'],
    ['dashboard', 'read', 'unit'], ['estimation', 'approve', 'unit'],
    ['estimation', 'create', 'own'], ['estimation', 'read', 'own'], ['estimation', 'read', 'unit'],
    ['estimation', 'update', 'own'], ['report', 'read', 'unit'], ['service_order', 'create', 'own'],
    ['service_order', 'read', 'unit'], ['service_order', 'read', 'own'], ['service_order', 'update', 'own'],
    ['work_order', 'create', 'own'], ['work_order', 'read', 'own'], ['work_order', 'read', 'unit'],
    ['work_order', 'update', 'own'], ['work_order', 'complete', 'own']
  ],
  service_advisor: [
    ['checklist', 'create', 'own'], ['checklist', 'read', 'own'], ['checklist', 'update', 'own'],
    ['dashboard', 'read', 'own'], ['estimation', 'create', 'own'], ['estimation', 'read', 'own'],
    ['estimation', 'update', 'own'], ['estimation', 'approve', 'own'], ['service_order', 'create', 'own'],
    ['service_order', 'delete', 'own'],
    ['service_order', 'read', 'own'], ['service_order', 'update', 'own'],
    ['customer', 'read', 'own'], ['reminder', 'read', 'own']
  ],
  packman: [
    ['dashboard', 'read', 'own'],
    ['stock_part', 'create', 'own'], ['stock_part', 'read', 'company'], ['stock_part', 'read', 'own'],
    ['stock_part', 'update', 'own'], ['stock_part', 'stock_in', 'own'], ['stock_part', 'stock_out', 'own'],
    ['supplier', 'create', 'own'], ['supplier', 'read', 'company'], ['supplier', 'read', 'own'],
    ['supplier', 'update', 'own'], ['supplier', 'delete', 'own'],
    ['supplier_price', 'create', 'own'], ['supplier_price', 'read', 'own'],
    ['supplier_price', 'update', 'own'], ['supplier_price', 'delete', 'own'],
    ['purchase_request', 'create', 'own'], ['purchase_request', 'read', 'unit'], ['purchase_request', 'read', 'own'],
    ['purchase_request', 'update', 'own'], ['purchase_request', 'approve', 'unit'],
    ['purchase_order', 'create', 'own'], ['purchase_order', 'read', 'unit'], ['purchase_order', 'read', 'own'],
    ['purchase_order', 'send', 'own'],
    ['goods_receipt', 'create', 'own'], ['goods_receipt', 'read', 'unit'], ['goods_receipt', 'read', 'own'],
    ['invoice_supplier', 'read', 'own'], ['invoice_supplier', 'read', 'unit'], ['invoice_supplier', 'create', 'own']
  ],
  finance: [
    ['dashboard', 'read', 'own'], ['cashflow', 'read', 'own'], ['cashflow', 'read', 'company'],
    ['reconciliation', 'read', 'own'], ['payment', 'transfer', 'own'], ['report', 'read', 'own'],
    ['invoice_supplier', 'read', 'own'], ['invoice_supplier', 'read', 'unit'],
    ['invoice_supplier', 'update', 'own']
  ],
  hrd_staff: [
    ['dashboard', 'read', 'own'], ['employee', 'read', 'own'], ['employee', 'read', 'company'],
    ['job_position', 'read', 'own'], ['attendance', 'read', 'own'], ['payroll', 'read', 'own'],
    ['performance', 'read', 'own']
  ]
}

// ─── 5. USER DEMO ───
const DEMO_USERS: { role: string; email: string; password: string; phone: string; employee: { full_name: string; nik: string; job_title: string; job_position: string } }[] = [
  {
    role: 'pimpinan_anak_perusahaan',
    email: 'agus@gmail.com',
    password: 'password123',
    phone: '081234000003',
    employee: { full_name: 'Agus Yadi', nik: '3273010101010004', job_title: 'Kepala Bengkel Pusat', job_position: 'Kepala Bengkel Pusat' }
  },
  {
    role: 'service_advisor',
    email: 'sa@gmail.com',
    password: 'password123',
    phone: '081234000001',
    employee: { full_name: 'Rina Putri', nik: '3273010101010002', job_title: 'Service Advisor', job_position: 'Service Advisor' }
  },
  {
    role: 'mekanik',
    email: 'mekanik@gmail.com',
    password: 'password123',
    phone: '081234000002',
    employee: { full_name: 'Dedi Kurniawan', nik: '3273010101010003', job_title: 'Mekanik', job_position: 'Mekanik' }
  },
  {
    role: 'packman',
    email: 'packman@gmail.com',
    password: 'password123',
    phone: '081234000004',
    employee: { full_name: 'Slamet Riyadi', nik: '3273010101010005', job_title: 'Packman Gudang', job_position: 'Packman Gudang' }
  },
  {
    role: 'finance',
    email: 'finance@gmail.com',
    password: 'password123',
    phone: '081234000006',
    employee: { full_name: 'Dewi Lestari', nik: '3273010101010006', job_title: 'Finance', job_position: 'Finance' }
  },
  {
    role: 'hrd_staff',
    email: 'hrd@gmail.com',
    password: 'password123',
    phone: '081234000007',
    employee: { full_name: 'Sari Wulandari', nik: '3273010101010007', job_title: 'HRD Staff', job_position: 'HRD Staff' }
  },
  {
    role: 'pimpinan_holding',
    email: 'direktur@gmail.com',
    password: 'password123',
    phone: '081234000008',
    employee: { full_name: 'Bambang Sutrisno', nik: '3273010101010008', job_title: 'Direktur Holding', job_position: 'Direktur Holding' }
  }
]

// ─── Helper ───
let holdingId = ''
let companyBmsId = ''

async function ensureUser(email: string, password: string, phone?: string): Promise<UserEntity> {
  const existing = await userRepo.findOne({ where: { email } })
  if (existing) return existing
  const user = await authService.register(email, password, phone)
  console.log(`  ✓ user: ${email}`)
  return user
}

async function ensureRole(name: string, displayName: string, level: number, companyId: string | null): Promise<string> {
  const existing = await roleService.roleRepo.findOne({ where: { name } })
  if (existing) return existing.id
  const role = await roleService.create({
    name,
    display_name: displayName,
    level,
    company_id: companyId,
    ...(name === 'superadmin' ? { is_system: true } : {})
  })
  console.log(`  ✓ role: ${name}`)
  return role.id
}

async function ensurePermissions(): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  for (const [resource, action, scope, description] of PERMISSIONS) {
    const key = `${resource}|${action}|${scope}`
    let perm = await permRepo.findOne({ where: { resource, action, scope } })
    if (!perm) {
      perm = await roleService.createPermission({ resource, action, scope, description })
      console.log(`  ✓ permission: ${key}`)
    }
    map.set(key, perm.id)
  }
  return map
}

async function ensureRolePermissions(permMap: Map<string, string>): Promise<void> {
  for (const [roleName, perms] of Object.entries(ROLE_PERMISSIONS)) {
    const role = await roleService.roleRepo.findOne({ where: { name: roleName } })
    if (!role) continue
    for (const [resource, action, scope] of perms) {
      const permId = permMap.get(`${resource}|${action}|${scope}`)
      if (!permId) {
        console.warn(`  ! permission tidak ditemukan utk ${roleName}: ${resource}.${action}(${scope}) — skip`)
        continue
      }
      const exists = await dataSource.query(
        `SELECT 1 FROM role_permissions WHERE role_id = $1 AND permission_id = $2 LIMIT 1`,
        [role.id, permId]
      )
      if (exists.length > 0) continue
      await roleService.assignPermission(role.id, permId)
      console.log(`  ✓ role_permission: ${roleName}.${resource}.${action}`)
    }
  }
}

async function ensureHolding(): Promise<void> {
  const existing = await holdingRepo.findOne({ where: { code: 'BE' } })
  if (existing) { holdingId = existing.id; return }
  const holding = await holdingRepo.save(holdingRepo.create({ name: 'PT Bima Empire', code: 'BE', address: 'Jl. Holding No. 1', phone: '021-5550001' }))
  holdingId = holding.id
  console.log('  ✓ holding: PT Bima Empire')
}

async function ensureCompanies(): Promise<void> {
  const bms = await companyRepo.findOne({ where: { code: 'BMS' } })
  if (bms) { companyBmsId = bms.id } else {
    const company = await companyRepo.save(companyRepo.create({ name: 'PT Bengkel Mobil Sejahtera', code: 'BMS', type: 'bengkel', address: 'Jl. Bengkel No. 12', holding_id: holdingId }))
    companyBmsId = company.id
    console.log('  ✓ company: PT Bengkel Mobil Sejahtera')
  }
  const ten = await companyRepo.findOne({ where: { code: 'TEN' } })
  if (!ten) {
    await companyRepo.save(companyRepo.create({ name: 'PT Tambang Emas Nusantara', code: 'TEN', type: 'tambang', address: 'Jl. Tambang No. 1', holding_id: holdingId }))
    console.log('  ✓ company: PT Tambang Emas Nusantara')
  }
}

const JOB_POSITIONS = [
  { name: 'Kepala Service Advisor', code: 'KSA', department: 'Workshop', level: 0 },
  { name: 'Service Advisor', code: 'SA', department: 'Workshop', level: 0 },
  { name: 'Kepala Mekanik', code: 'KM', department: 'Workshop', level: 0 },
  { name: 'Mekanik', code: 'KMA', department: 'Workshop', level: 0 },
  { name: 'Kepala Bengkel Pusat', code: 'KBP', department: 'Workshop', level: 1 },
  { name: 'Packman Gudang', code: 'PKM', department: 'Gudang', level: 0 },
  { name: 'Finance', code: 'FIN', department: 'Finance', level: 0 },
  { name: 'HRD Staff', code: 'HRD', department: 'HRD', level: 0 },
  { name: 'Direktur Holding', code: 'DIR', department: 'Holding', level: 1 }
] as const

async function ensureJobPositions(): Promise<Map<string, string>> {
  const map = new Map<string, string>()
  for (const jp of JOB_POSITIONS) {
    let pos = await jobPosRepo.findOne({ where: { code: jp.code } })
    if (!pos) {
      pos = await jobPosRepo.save(jobPosRepo.create({ ...jp, company_id: companyBmsId }))
      console.log(`  ✓ job position: ${jp.name}`)
    }
    map.set(jp.name, pos.id)
  }
  return map
}

async function ensureEmployee(userId: string, emp: { full_name: string; nik: string; job_title: string; job_position: string }, jobPosMap: Map<string, string>): Promise<void> {
  const existing = await employeeRepo.findOne({ where: { user_id: userId } })
  if (existing) return
  await employeeService.create({
    user_id: userId,
    full_name: emp.full_name,
    nik: emp.nik,
    job_position_id: jobPosMap.get(emp.job_position),
    job_title: emp.job_title,
    hire_date: HIRE_DATE
  })
  console.log(`  ✓ employee: ${emp.full_name}`)
}

// Item standar inspeksi kendaraan masuk — standar bengkel (bquick-style)
const DEFAULT_CHECKLIST_TEMPLATE_NAME = 'Inspeksi Kendaraan Masuk'
const DEFAULT_CHECKLIST_ITEMS = [
  'KM / Odometer',
  'Level minyak rem',
  'Level air radiator',
  'Level air wiper',
  'Tekanan angin ban depan',
  'Tekanan angin ban belakang',
  'Kondisi ban (aus/retak/benjol)',
  'Kondisi velg',
  'Kondisi bumper depan',
  'Kondisi bumper belakang',
  'Kondisi kap mesin',
  'Kondisi spion',
  'Kondisi kaca (depan/samping/belakang)',
  'Lampu depan (high/low)',
  'Lampu senja & sein',
  'Lampu rem & mundur',
  'Klason / horn',
  'Wiper depan',
  'Kondisi jok & interior',
  'AC (dingin / tidak)',
  'Audio & kelistrikan aksesori',
  'Power window',
  'Kunci & central lock',
  'Air aki',
  'Kondisi bearing roda',
  'Kebocoran oli (di bawah kendaraan)'
]

async function ensureChecklistTemplates(): Promise<void> {
  for (const c of await companyRepo.find({ where: { type: 'bengkel' } })) {
    let tpl = await checklistTemplateRepo.findOne({
      where: { company_id: c.id, name: DEFAULT_CHECKLIST_TEMPLATE_NAME }
    })
    if (!tpl) {
      tpl = await checklistTemplateRepo.save(checklistTemplateRepo.create({
        company_id: c.id,
        name: DEFAULT_CHECKLIST_TEMPLATE_NAME,
        code: 'INS-STD',
        is_default: true
      }))
      console.log(`  ✓ template checklist: ${DEFAULT_CHECKLIST_TEMPLATE_NAME} (${c.code})`)
    } else if (!tpl.is_default) {
      await checklistTemplateRepo.update(tpl.id, { is_default: true })
    }

    const itemCount = await checklistTemplateItemRepo.count({ where: { template_id: tpl.id } })
    if (itemCount === 0) {
      await checklistTemplateItemRepo.save(
        DEFAULT_CHECKLIST_ITEMS.map((label, idx) =>
          checklistTemplateItemRepo.create({
            template_id: tpl.id,
            label,
            sort_order: idx + 1
          })
        )
      )
      console.log(`  ✓ ${DEFAULT_CHECKLIST_ITEMS.length} item checklist standar (${c.code})`)
    }
  }
}

async function ensureBengkelMasterData(): Promise<void> {
  const customer = await customerRepo.findOne({ where: { name: 'Budi Santoso', company_id: companyBmsId } })
  let customerId = customer?.id ?? ''
  if (!customerId) {
    const c = await customerRepo.save(customerRepo.create({ company_id: companyBmsId, customer_type: 'individual', name: 'Budi Santoso', phone: '081234567891', email: 'budi@gmail.com', address: 'Jl. Merdeka No. 1' }))
    customerId = c.id
    console.log('  ✓ customer: Budi Santoso')
  }

  const corp = await customerRepo.findOne({ where: { name: 'PT Transport Nusantara', company_id: companyBmsId } })
  if (!corp) {
    await customerRepo.save(customerRepo.create({ company_id: companyBmsId, customer_type: 'corporate', name: 'PT Transport Nusantara', phone: '021-5550011', npwp: '01.234.567.8-901.000', pic_name: 'Andi', pic_phone: '081298765432' }))
    console.log('  ✓ customer: PT Transport Nusantara')
  }

  const v1 = await vehicleRepo.findOne({ where: { plat_no: 'B 1234 XYZ', company_id: companyBmsId } })
  if (!v1) {
    await vehicleRepo.save(vehicleRepo.create({ company_id: companyBmsId, customer_id: customerId, nomor_rangka: 'MHFM1BA3JLJ012345', nomor_mesin: 'K24A1234567', plat_no: 'B 1234 XYZ', merk: 'Honda', model: 'Brio', tahun: 2022, warna: 'Putih', kilometer: 15000 }))
    console.log('  ✓ vehicle: B 1234 XYZ (Honda Brio)')
  }

  const v2 = await vehicleRepo.findOne({ where: { plat_no: 'B 5678 CD', company_id: companyBmsId } })
  if (!v2) {
    await vehicleRepo.save(vehicleRepo.create({ company_id: companyBmsId, customer_id: customerId, nomor_rangka: 'MHFM1BA3JLJ012346', nomor_mesin: 'CKA1234567', plat_no: 'B 5678 CD', merk: 'Honda', model: 'Beat', tahun: 2021, warna: 'Hitam', kilometer: 22000 }))
    console.log('  ✓ vehicle: B 5678 CD (Honda Beat)')
  }

  const js = await jobStandardRepo.findOne({ where: { code: 'JS-GANTI-OLI', company_id: companyBmsId } })
  if (!js) {
    await jobStandardRepo.save(jobStandardRepo.create({ company_id: companyBmsId, code: 'JS-GANTI-OLI', name: 'Ganti Oli Mesin', category: 'service', standard_minutes: 30, unit_price: 150000 }))
    console.log('  ✓ job standard: JS-GANTI-OLI')
  }

  const part = await partRepo.findOne({ where: { part_no: 'PN-OLI-5W30', company_id: companyBmsId } })
  if (!part) {
    await partRepo.save(partRepo.create({ company_id: companyBmsId, part_no: 'PN-OLI-5W30', name: 'Oli Mesin 5W-30 1L', category: 'Pelumas', unit: 'pcs', stock_qty: 10, min_stock: 5, purchase_price: 45000, selling_price: 60000, location: 'Rak A-01' }))
    console.log('  ✓ part: PN-OLI-5W30')
  }
}

// ─── MAIN ───
async function main(): Promise<void> {
  console.log('── Seeder dimulai ──\n')

  console.log('[1/7] Superadmin')
  const superadminUser = await ensureUser(SUPERADMIN.email, SUPERADMIN.password, SUPERADMIN.phone)

  console.log('\n[2/7] Role')
  await ensureRole('superadmin', 'Super Admin', 10, null)
  await ensureRole('pimpinan_holding', 'Pimpinan Holding', 9, null)
  await ensureRole('pimpinan_anak_perusahaan', 'Pimpinan Anak Perusahaan', 5, null) // company di-assign setelah company dibuat
  await ensureRole('mekanik_supervisor', 'Kepala Mekanik', 4, null)
  await ensureRole('service_advisor_supervisor', 'Kepala Service Advisor', 4, null)
  await ensureRole('mekanik', 'Mekanik', 3, null)
  await ensureRole('service_advisor', 'Service Advisor', 3, null)
  await ensureRole('packman', 'Packman (Stok & Purchasing)', 3, null)
  await ensureRole('finance', 'Finance / Kasir', 3, null)
  await ensureRole('hrd_staff', 'HRD Staff', 3, null)

  console.log('\n[3/7] Permission + mapping role→permission')
  const permMap = await ensurePermissions()
  await ensureRolePermissions(permMap)

  console.log('\n[4/7] Organisasi (holding, company, job position)')
  await ensureHolding()
  await ensureCompanies()

  // Assign company_id ke role company-scope setelah company dibuat
  for (const roleName of ROLES.filter((r) => r.company_scope === 'company').map((r) => r.name)) {
    const role = await roleService.roleRepo.findOne({ where: { name: roleName } })
    if (role && role.company_id === null) {
      await roleService.roleRepo.update(role.id, { company_id: companyBmsId })
      console.log(`  ✓ role ${roleName} → company BMS`)
    }
  }

  const jobPosMap = await ensureJobPositions()

  console.log('\n[5/7] Assign role superadmin (global)')
  const superadminRole = await roleService.roleRepo.findOne({ where: { name: 'superadmin' } })
  await roleService.assignRoleToUser({ company_id: null, user_id: superadminUser.id, role_id: superadminRole!.id, is_primary: true })
  console.log('  ✓ superadmin di-assign role global')

  console.log('\n[6/7] User demo + employee')
  for (const demo of DEMO_USERS) {
    const user = await ensureUser(demo.email, demo.password, demo.phone)
    const role = await roleService.roleRepo.findOne({ where: { name: demo.role } })
    const isHoldingRole = ['pimpinan_holding'].includes(demo.role)
    await roleService.assignRoleToUser({ company_id: isHoldingRole ? null : companyBmsId, user_id: user.id, role_id: role!.id, is_primary: true })
    await ensureEmployee(user.id, demo.employee, jobPosMap)
    console.log(`  ✓ ${demo.email} → role ${demo.role}`)
  }

  console.log('\n[7/7] Data master bengkel (customer, vehicle, job standard, part)')
  await ensureBengkelMasterData()
  await ensureChecklistTemplates()

  console.log('\n── Seeder selesai ──')
  console.log('Login superadmin: superadmin@gmail.com / P@55w0rd')
  console.log('Login demo      : agus@gmail.com (pimpinan) | direktur@gmail.com (holding) | sa@gmail.com | mekanik@gmail.com | packman@gmail.com | finance@gmail.com | hrd@gmail.com (password123)')

  await dataSource.destroy()
  process.exit(0)
}

main().catch((e) => {
  console.error('Seeder gagal:', e)
  process.exit(1)
})