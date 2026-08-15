// src/modules/file-upload/constants/file-context.ts

/**
 * Registri konteks upload.
 *
 * Satu konteks = satu `uploadable_type` + aturan validasinya.
 * Aturan ini yang dipakai sebagai SATU-SATUNYA sumber validasi (backend),
 * bukan hasil kiriman content-type dari client mentah-mentah.
 *
 * `folder` — segmen pertama object key (grouping top-level di bucket).
 *   uploadable_type  →  folder
 *   user_profile     →  profiles
 *   invoice_supplier →  invoices
 *   payment_proof    →  payments
 */
export interface FileContextConfig {
  /** Segmen folder pertama di object key. Contoh: 'invoices' */
  folder: string
  /** MIME types yang diizinkan untuk konteks ini */
  allowedMimeTypes: string[]
  /** Extension yang diizinkan (dicek dari nama file, pelengkap mime-type) */
  allowedExtensions: string[]
  /** Batas ukuran maksimal (bytes) */
  maxSizeBytes: number
}

export const FILE_CONTEXTS: Record<string, FileContextConfig> = {
  // Foto profile user — image only
  user_profile: {
    folder: 'profiles',
    allowedMimeTypes: ['image/jpeg', 'image/png'],
    allowedExtensions: ['jpg', 'jpeg', 'png'],
    maxSizeBytes: 2 * 1024 * 1024, // 2 MB
  },

  // Upload invoice pengeluaran (invoice_supplier) — PDF ATAU foto bukti invoice
  invoice_supplier: {
    folder: 'invoices',
    allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png'],
    allowedExtensions: ['pdf', 'jpg', 'jpeg', 'png'],
    maxSizeBytes: 10 * 1024 * 1024, // 10 MB
  },

  // Bukti pembayaran/transfer — image only
  payment_proof: {
    folder: 'payments',
    allowedMimeTypes: ['image/jpeg', 'image/png'],
    allowedExtensions: ['jpg', 'jpeg', 'png'],
    maxSizeBytes: 5 * 1024 * 1024, // 5 MB
  },

  // Foto profile karyawan (employee) — image only
  employee_photo: {
    folder: 'profiles',
    allowedMimeTypes: ['image/jpeg', 'image/png'],
    allowedExtensions: ['jpg', 'jpeg', 'png'],
    maxSizeBytes: 2 * 1024 * 1024, // 2 MB
  },

  // Logo perusahaan (company / unit bisnis) — image only
  company_logo: {
    folder: 'companies',
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    allowedExtensions: ['jpg', 'jpeg', 'png', 'webp'],
    maxSizeBytes: 2 * 1024 * 1024, // 2 MB
  },

  // Foto evidence item checklist kendaraan (bukti kondisi fisik) — image only, opsional
  checklist_photo: {
    folder: 'checklists',
    allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
    allowedExtensions: ['jpg', 'jpeg', 'png', 'webp'],
    maxSizeBytes: 5 * 1024 * 1024, // 5 MB
  },
} as const

export type UploadableType = keyof typeof FILE_CONTEXTS

/** Helper: ambil konfigurasi konteks, null kalau konteks tidak terdaftar. */
export function getFileContext(uploadableType: string): FileContextConfig | null {
  return FILE_CONTEXTS[uploadableType as UploadableType] ?? null
}