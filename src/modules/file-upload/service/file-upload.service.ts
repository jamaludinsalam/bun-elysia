// src/modules/file-upload/service/file-upload.service.ts
import { randomUUID } from 'node:crypto'
import path from 'node:path'
import { Repository, DataSource, LessThan } from 'typeorm'
import { FileUploadEntity } from '../entities/file-upload.entity'
import { getFileContext } from '../constants/file-context'
import { minioClient, SIGMA_BUCKET } from '../../../infrastructure/storage/minio'
import { environment } from '../../../config/environtment.constant'
import { BusinessError, StatusCode } from '../../../infrastructure/plugins/business-error'

export interface RequestUploadDto {
  /** Nama file asli dari client, contoh: 'nota-supplier.pdf' */
  filename: string
  /** MIME type yang diklaim client — TETAP DIVALIDASI, tidak dipercaya mentah */
  contentType: string
  /** uploadable_type: 'invoice_supplier' | 'user_profile' | 'payment_proof' | dll */
  uploadableType: string
  /** FK ke entity pemilik (contoh: id invoice) */
  uploadableId: string
  /** Company scope — dipakai di object key supaya folder terisolasi antar company */
  companyId: string
  /** User yang request (dari token) */
  uploadedBy?: string
}

export interface PresignedUploadResult {
  fileUploadId: string
  objectKey: string
  presignedUrl: string
  expiresInSeconds: number
  maxSizeBytes: number
  allowedContentTypes: string[]
}

export class FileUploadService {
  private fileRepo: Repository<FileUploadEntity>

  constructor(dataSource: DataSource) {
    this.fileRepo = dataSource.getRepository(FileUploadEntity)
  }

  // ─── Object Key Convention ───
  // {context}/{company_id}/{entity_type}/{entity_id}/{uuid}-{original_filename}
  // Contoh: invoices/comp-001/invoice_supplier/inv-123/a1b2c3-nota-supplier.pdf
  private generateObjectKey(dto: {
    filename: string
    uploadableType: string
    uploadableId: string
    companyId: string
  }): string {
    const config = getFileContext(dto.uploadableType)
    if (!config) {
      throw new BusinessError(`Konteks upload tidak dikenal: ${dto.uploadableType}`, StatusCode.BadRequest)
    }

    const safeFilename = this.sanitizeFilename(dto.filename)
    const uuid = randomUUID().slice(0, 8)

    return [config.folder, dto.companyId, dto.uploadableType, dto.uploadableId, `${uuid}-${safeFilename}`].join('/')
  }

  /** Buang path traversal & karakter berbahaya, batasi panjang */
  private sanitizeFilename(filename: string): string {
    const base = path.basename(filename)
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .slice(0, 120)
    return base || 'file'
  }

  // ─── Validasi whitelist (backend, bukan client-side) ───
  private validateUpload(dto: RequestUploadDto): void {
    const config = getFileContext(dto.uploadableType)
    if (!config) {
      throw new BusinessError(`Konteks upload tidak dikenal: ${dto.uploadableType}`, StatusCode.BadRequest)
    }

    // 1. MIME type
    if (!config.allowedMimeTypes.includes(dto.contentType)) {
      throw new BusinessError(
        `Content-Type '${dto.contentType}' tidak diizinkan untuk konteks '${dto.uploadableType}'. ` +
          `Diizinkan: ${config.allowedMimeTypes.join(', ')}`,
        StatusCode.UnsupportedMediaType
      )
    }

    // 2. Extension (dari nama file)
    const ext = path.extname(dto.filename).slice(1).toLowerCase()
    if (!config.allowedExtensions.includes(ext)) {
      throw new BusinessError(
        `Extension '.${ext || '(kosong)'}' tidak diizinkan untuk konteks '${dto.uploadableType}'. ` +
          `Diizinkan: ${config.allowedExtensions.map((e) => `.${e}`).join(', ')}`,
        StatusCode.UnsupportedMediaType
      )
    }
  }

  // ─── Step 3-5: insert record pending + generate presigned PUT URL ───
  async presign(dto: RequestUploadDto): Promise<PresignedUploadResult> {
    this.validateUpload(dto)

    const objectKey = this.generateObjectKey(dto)
    const expiresInSeconds = environment.storage.minio.presignedPutExpires

    // Record dibuat SEBELUM URL dikeluarkan, jadi orphaned file (client PUT sukses
    // tapi tidak pernah confirm) masih terlacak & bisa di-cleanup oleh job.
    //@ts-ignore
    const record = this.fileRepo.create({
      object_key: objectKey,
      bucket: SIGMA_BUCKET,
      original_filename: dto.filename,
      content_type: dto.contentType,
      size_bytes: null,
      uploadable_type: dto.uploadableType,
      uploadable_id: dto.uploadableId,
      status: 'pending_confirmation',
      uploaded_by: dto.uploadedBy,
    })
    const saved = await this.fileRepo.save(record)

    // Catatan soal batas ukuran:
    // minio-js `presignedPutObject` tidak mendukung kondisi content-length-range
    // (itu hanya tersedia via PostPolicy untuk POST form). Batas ukuran tetap
    // divalidasi SERVER-SIDE di step confirm lewat HeadObject/statObject —
    // bukan cuma validasi client-side.
    let presignedUrl: string
    try {
      presignedUrl = await minioClient.presignedPutObject(
        SIGMA_BUCKET,
        objectKey,
        expiresInSeconds
      )
    } catch (error) {
      // Gagal generate URL → batalkan record yang barusan dibuat, jangan sampai
      // jadi orphan pending_confirmation.
      //@ts-ignore
      await this.fileRepo.delete(saved.id)
      throw new BusinessError(
        'Gagal membuat presigned URL di object storage. Pastikan MinIO tersedia.',
        StatusCode.InternalServerError
      )
    }

    const config = getFileContext(dto.uploadableType)!

    return {
          //@ts-ignore
      fileUploadId: saved.id,
      objectKey,
      presignedUrl,
      expiresInSeconds,
      maxSizeBytes: config.maxSizeBytes,
      allowedContentTypes: config.allowedMimeTypes,
    }
  }

  /** Company scope tercantum di segmen ke-2 object key → pakai untuk otorisasi multi-tenant. */
  private getCompanyIdFromObjectKey(objectKey: string): string {
    return objectKey.split('/')[1] ?? ''
  }

  /**
   * Load record + otorisasi multi-tenant.
   * - Scope `holding` → boleh akses file SEMUA company.
   * - Scope lain → harus `company_id` yang sama dengan company file.
   */
  private async getRecordForActor(id: string, actor?: { company_id?: string; scope?: string }): Promise<FileUploadEntity> {
    const record = await this.fileRepo.findOne({ where: { id } })
    if (!record) throw new BusinessError('Record upload tidak ditemukan', StatusCode.NotFound)

    const recordCompanyId = this.getCompanyIdFromObjectKey(record.object_key)
    const isHolding = actor?.scope === 'holding'
    if (!isHolding && recordCompanyId !== actor?.company_id) {
      throw new BusinessError('Akses ditolak: file ini milik company lain', StatusCode.Forbidden)
    }
    return record
  }

  // ─── Step 8-9: verifikasi HeadObject + update status active ───
  async confirm(id: string, actor?: { company_id?: string; scope?: string }): Promise<FileUploadEntity> {
    const record = actor ? await this.getRecordForActor(id, actor) : await this.fileRepo.findOne({ where: { id } })

    if (!record) throw new BusinessError('Record upload tidak ditemukan', StatusCode.NotFound)
    if (record.status !== 'pending_confirmation') {
      throw new BusinessError(
        `Upload sudah berstatus '${record.status}', tidak bisa dikonfirmasi ulang`,
        StatusCode.Conflict
      )
    }

    // HeadObject di MinIO — verifikasi file BENAR-BENAR ada di storage.
    let stat
    try {
      stat = await minioClient.statObject(record.bucket, record.object_key)
    } catch {
      throw new BusinessError(
        'File belum ditemukan di object storage. Pastikan PUT ke MinIO sudah selesai.',
        StatusCode.NotFound
      )
    }

    // Cek ukuran vs whitelist konteks
    const config = getFileContext(record.uploadable_type)
    if (!config) {
      throw new BusinessError(
        `Konteks upload '${record.uploadable_type}' tidak dikenal`,
        StatusCode.BadRequest
      )
    }

    if (stat.size > config.maxSizeBytes) {
      await this.removeObject(record)
      throw new BusinessError(
        `Ukuran file ${stat.size} bytes melebihi batas ${config.maxSizeBytes} bytes untuk konteks ini`,
        StatusCode.PayloadTooLarge
      )
    }

    // Cek content-type object di MinIO vs whitelist
    const objectContentType = (stat.metaData?.contentType ?? '').split(';')[0].trim()
    if (objectContentType && !config.allowedMimeTypes.includes(objectContentType)) {
      await this.removeObject(record)
      throw new BusinessError(
        `Content-Type object '${objectContentType}' tidak cocok dengan whitelist konteks`,
        StatusCode.UnsupportedMediaType
      )
    }

    record.status = 'active'
    record.size_bytes = stat.size
    record.content_type = objectContentType || record.content_type
    return this.fileRepo.save(record)
  }

  // ─── GET presigned URL untuk display/download (temporary, tidak disimpan) ───
  async getPresignedGetUrl(id: string, actor?: { company_id?: string; scope?: string }): Promise<{ url: string; record: FileUploadEntity }> {
    const record = actor ? await this.getRecordForActor(id, actor) : await this.fileRepo.findOne({ where: { id } })

    if (!record) throw new BusinessError('File tidak ditemukan.', StatusCode.NotFound)
    if (record.status !== 'active') {
      throw new BusinessError('File tidak ditemukan.', StatusCode.NotFound)
    }

    // Verifikasi object BENAR-BENAR ada di MinIO — object sudah terhapus dianggap tidak ada.
    try {
      await minioClient.statObject(record.bucket, record.object_key)
    } catch {
      throw new BusinessError('File tidak ditemukan.', StatusCode.NotFound)
    }

    const url = await minioClient.presignedGetObject(
      record.bucket,
      record.object_key,
      environment.storage.minio.presignedGetExpires
    )

    return { url, record }
  }

  /**
   * Hapus file (foto evidence & sejenisnya).
   * - Hanya file `active` yang bisa dihapus; `pending_confirmation` → 409.
   * - Soft-delete record (status → `inactive`) + hapus object MinIO (best-effort,
   *   object yang sudah tidak ada tidak dianggap error).
   * - Idempotent: file yang sudah non-active (inactive/deleted/superseded) → sukses tanpa error.
   */
  async remove(id: string, actor?: { company_id?: string; scope?: string }): Promise<void> {
    const record = actor ? await this.getRecordForActor(id, actor) : await this.fileRepo.findOne({ where: { id } })

    if (!record) throw new BusinessError('File tidak ditemukan.', StatusCode.NotFound)

    // Idempotent — sudah non-active, anggap berhasil.
    if (record.status !== 'active') {
      if (record.status === 'pending_confirmation') {
        throw new BusinessError('File belum dikonfirmasi.', StatusCode.Conflict)
      }
      return
    }

    // Hapus object dari MinIO (best-effort). Jika object sudah tidak ada, tetap lanjut soft-delete.
    try {
      await this.removeObject(record)
    } catch (error) {
      console.error(`[file-upload] Gagal hapus object ${record.object_key}:`, error)
    }

    record.status = 'inactive'
    await this.fileRepo.save(record)
  }

  /** List file yang melekat pada entity (untuk integrasi module lain). */
  async findForEntity(uploadableType: string, uploadableId: string): Promise<FileUploadEntity[]> {
    return this.fileRepo.find({
      where: { uploadable_type: uploadableType, uploadable_id: uploadableId, status: 'active' },
      order: { created_at: 'DESC' },
    })
  }

  /**
   * Tandai file lain (selain yang baru dikonfirmasi) sebagai `superseded` saat
   * file primer sebuah entity diganti (mis. logo company di-replace).
   * File superseded tidak lagi dikembalikan `findForEntity`/`getEntityPhotoUrl`,
   * dan object-nya dibersihkan oleh job file-upload-cleanup.
   */
  async supersedeEntityFiles(uploadableType: string, uploadableId: string, exceptId: string): Promise<number> {
    const actives = await this.fileRepo.find({
      where: { uploadable_type: uploadableType, uploadable_id: uploadableId, status: 'active' },
    })
    const toSupersede = actives.filter((f) => f.id !== exceptId)
    if (toSupersede.length === 0) return 0

    await this.fileRepo
      .createQueryBuilder()
      .update(FileUploadEntity)
      .set({ status: 'superseded' })
      .where('id IN (:...ids)', { ids: toSupersede.map((f) => f.id) })
      .execute()

    return toSupersede.length
  }

  /**
   * Ambil presigned GET URL untuk file "primer" sebuah entity (misal foto profile).
   * Dipakai supaya response GET detail entity langsung berisi photo_url — frontend tinggal render.
   * Mengembalikan null kalau belum ada file aktif.
   */
  async getEntityPhotoUrl(uploadableType: string, uploadableId: string): Promise<string | null> {
    const file = await this.fileRepo.findOne({
      where: { uploadable_type: uploadableType, uploadable_id: uploadableId, status: 'active' },
      order: { created_at: 'DESC' },
    })
    if (!file) return null

    return minioClient.presignedGetObject(
      file.bucket,
      file.object_key,
      environment.storage.minio.presignedGetExpires
    )
  }

  /**
   * Pindahkan SEMUA file aktif milik sebuah entity ke company lain.
   * Dipakai saat entity dimutasi antar company (contoh: employee pindah anak perusahaan).
   *
   * Strategi: object di-COPY ke prefix company baru (object key baru),
   * object lama dihapus, `object_key` di DB diperbarui. File tetap mengikuti entity.
   * Aman dijalankan ulang (idempotent) — skip kalau company sudah sama.
   */
  async moveFilesToCompany(uploadableType: string, uploadableId: string, toCompanyId: string): Promise<FileUploadEntity[]> {
    const files = await this.fileRepo.find({
      where: { uploadable_type: uploadableType, uploadable_id: uploadableId, status: 'active' },
    })

    for (const file of files) {
      const fromCompanyId = this.getCompanyIdFromObjectKey(file.object_key)
      if (fromCompanyId === toCompanyId) continue

      // Ganti segmen company di object key, sisanya (folder/type/id/uuid-filename) tetap
      const segments = file.object_key.split('/')
      segments[1] = toCompanyId
      const newKey = segments.join('/')

      await minioClient.copyObject(file.bucket, newKey, `${file.bucket}/${file.object_key}`)
      await this.removeObject(file)

      file.object_key = newKey
      await this.fileRepo.save(file)
    }

    return files
  }

  /**
   * Cleanup orphaned files:
   * - record `pending_confirmation` yang umurnya lebih dari batas (default 1 jam)
   *   → object di MinIO dihapus (kalau ada), record ditandai `deleted`.
   * - record `superseded` (file lama yang sudah diganti, mis. logo company)
   *   → object di MinIO dihapus, record ditandai `deleted`.
   * - record `inactive` (file yang dihapus user via DELETE /uploads/:id)
   *   → object di MinIO dihapus, record ditandai `deleted`.
   */
  async cleanupExpiredPending(): Promise<number> {
    const cutoff = new Date(Date.now() - environment.storage.minio.pendingCleanupAfterHours * 3600_000)

    const stale = await this.fileRepo.find({
      where: { status: 'pending_confirmation', created_at: LessThan(cutoff) },
    })

    for (const record of stale) {
      try {
        await this.removeObject(record)
      } catch (error) {
        console.error(`[file-upload-cleanup] Gagal hapus object ${record.object_key}:`, error)
      }
      record.status = 'deleted'
      await this.fileRepo.save(record)
    }

    if (stale.length > 0) {
      console.log(`[file-upload-cleanup] Menandai ${stale.length} upload pending kadaluarsa menjadi deleted`)
    }

    // File superseded (diganti) juga dihapus object-nya — siapapun umurnya, karena
    // sudah tidak lagi dirujuk sebagai file primer entity.
    const superseded = await this.fileRepo.find({ where: { status: 'superseded' } })
    for (const record of superseded) {
      try {
        await this.removeObject(record)
      } catch (error) {
        console.error(`[file-upload-cleanup] Gagal hapus object superseded ${record.object_key}:`, error)
      }
      record.status = 'deleted'
      await this.fileRepo.save(record)
    }

    if (superseded.length > 0) {
      console.log(`[file-upload-cleanup] Membersihkan ${superseded.length} file superseded (logo diganti)`)
    }

    // File inactive (dihapus user) — object sudah dihapus saat DELETE, record tinggal ditandai deleted.
    const inactive = await this.fileRepo.find({ where: { status: 'inactive' } })
    for (const record of inactive) {
      try {
        await this.removeObject(record)
      } catch (error) {
        console.error(`[file-upload-cleanup] Gagal hapus object inactive ${record.object_key}:`, error)
      }
      record.status = 'deleted'
      await this.fileRepo.save(record)
    }

    if (inactive.length > 0) {
      console.log(`[file-upload-cleanup] Membersihkan ${inactive.length} file inactive (dihapus user)`)
    }

    return stale.length + superseded.length + inactive.length
  }

  /** Hapus object dari MinIO (best-effort — 404 dianggap sukses). */
  private async removeObject(record: FileUploadEntity): Promise<void> {
    try {
      await minioClient.removeObject(record.bucket, record.object_key)
    } catch (error: any) {
      // Object sudah tidak ada = hasil yang sama
      if (!error?.code || error.code !== 'NoSuchKey') throw error
    }
  }
}