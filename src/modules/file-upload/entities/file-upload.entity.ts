// src/modules/file-upload/entities/file-upload.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm'

/**
 * Tabel generik (polymorphic) untuk semua file upload.
 *
 * Tidak ada tabel per-konteks dengan kolom photo_url/invoice_url sendiri-sendiri.
 * Setiap file = satu baris, entity pemilik ditandai lewat `uploadable_type` + `uploadable_id`.
 *
 * Kolom `status`:
 *   - pending_confirmation : presigned URL sudah dibuat, client belum upload/konfirmasi
 *   - active               : sudah terverifikasi HeadObject di MinIO
 *   - inactive             : dihapus user (DELETE /uploads/:id) — object sudah dihapus dari MinIO
 *   - deleted              : sudah dihapus / gagal verifikasi / di-cleanup
 */
@Entity('file_uploads')
@Index(['uploadable_type', 'uploadable_id'])
@Index(['status', 'created_at'])
export class FileUploadEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  /** Path lengkap di MinIO. SATU-SATUNYA referensi persist — jangan simpan presigned URL. */
  @Column({ type: 'text' })
  object_key: string

  @Column({ type: 'varchar', length: 100 })
  bucket: string

  @Column({ type: 'text' })
  original_filename: string

  @Column({ type: 'varchar', length: 100 })
  content_type: string

  @Column({ type: 'bigint', nullable: true })
  size_bytes: number

  /** 'invoice_supplier' | 'user_profile' | 'payment_proof' | dll (dari FILE_CONTEXTS) */
  @Column({ type: 'varchar', length: 50 })
  uploadable_type: string

  /** FK polymorphic ke entity pemilik file */
  @Column({ type: 'uuid' })
  uploadable_id: string

  /** pending_confirmation | active | inactive | deleted | superseded */
  @Column({ type: 'varchar', length: 30, default: 'pending_confirmation' })
  status: string

  /** FK ke users (siapa yang request upload) */
  @Column({ type: 'uuid', nullable: true })
  uploaded_by: string

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}