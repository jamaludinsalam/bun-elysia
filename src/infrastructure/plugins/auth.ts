// src/infrastructure/plugins/auth.ts

import { AuthContext } from "./auth.plugin"
import { BusinessError, StatusCode } from "./business-error"

/**
 * Baca user dari context yang sudah di-derive oleh authPlugin global.
 * AuthPlugin di-register di src/index.ts, jadi `ctx.user` selalu tersedia saat runtime.
 */
export function getCurrentUser(ctx: any): NonNullable<AuthContext['user']> {
  const user = ctx?.user
  if (!user) throw new BusinessError('Unauthorized. Please login.', StatusCode.Unauthorized)
  return user
}

// ─── Daftar role per domain (disesuaikan dengan seed data) ───

/** Scope sesuai level role (lihat getScopeFromRoleLevel di auth.service.ts): >=10 holding, >=5 company, >=4 unit, else own */
export const ROLE_SCOPES = {
  superadmin: 'holding',
  pimpinan_anak_perusahaan: 'company',
  service_advisor_supervisor: 'unit',
  mekanik_supervisor: 'unit',
  service_advisor: 'own',
  mekanik: 'own'
} as const

/** Admin level holding (superadmin) — kelola user, role, permission, company, job position, employee, holding */
export const HOLDING_ADMIN_ROLES = [
  'superadmin'
]

/** Admin level company (pimpinan anak perusahaan) — kelola unit & data company-nya sendiri */
export const COMPANY_ADMIN_ROLES = [
  'superadmin',
  'pimpinan_anak_perusahaan'
]

/** Supervisor level unit (SA/Mekanik supervisor & di atasnya) */
export const UNIT_SUPERVISOR_ROLES = [
  'superadmin',
  'pimpinan_anak_perusahaan',
  'service_advisor_supervisor',
  'mekanik_supervisor'
]

/** Role yang boleh mengelola data master bengkel (customer, vehicle) */
export const BENGKEL_ROLES = [
  'superadmin',
  'pimpinan_anak_perusahaan',
  'service_advisor_supervisor',
  'service_advisor',
  'mekanik_supervisor',
  'mekanik'
]

/** Role yang menangani intake, estimasi, & approval order (Service Advisor & atasnya) */
export const SA_ORDER_ROLES = [
  'superadmin',
  'pimpinan_anak_perusahaan',
  'service_advisor_supervisor',
  'service_advisor'
]

/** Role yang boleh input checklist & item pekerjaan */
export const WORKSHOP_ROLES = [
  'superadmin',
  'pimpinan_anak_perusahaan',
  'service_advisor_supervisor',
  'service_advisor',
  'mekanik_supervisor',
  'mekanik'
]

/** Role finance & kasir — eksekusi transfer, upload bukti pembayaran, rekonsiliasi kas */
export const FINANCE_ROLES = [
  'superadmin',
  'pimpinan_anak_perusahaan',
  'finance',
  'kasir'
]

/** Role packman — kelola stok part, purchase request, data & harga supplier */
export const PACKMAN_ROLES = [
  'superadmin',
  'pimpinan_anak_perusahaan',
  'packman'
]