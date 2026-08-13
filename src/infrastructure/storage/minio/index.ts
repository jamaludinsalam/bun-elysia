// src/infrastructure/storage/minio/index.ts
import { Client } from 'minio'
import { environment } from '../../../config/environtment.constant'

/**
 * Client MinIO global (singleton).
 * Seluruh modul memakai instance ini — TIDAK perlu instantiate ulang per service.
 */
export const minioClient = new Client({
  endPoint: environment.storage.minio.endpoint,
  port: environment.storage.minio.port,
  useSSL: environment.storage.minio.useSSL,
  accessKey: environment.storage.minio.accessKey,
  secretKey: environment.storage.minio.secretKey,
  region: environment.storage.minio.region,
})

/** Bucket utama SIGMA untuk semua file (bucket tetap private, akses via presigned URL). */
export const SIGMA_BUCKET = environment.storage.minio.bucket

/**
 * Pastikan bucket ada. Dipanggil sekali saat aplikasi boot.
 * Idempotent — aman dipanggil berkali-kali.
 */
export async function ensureBucket(): Promise<void> {
  const exists = await minioClient.bucketExists(SIGMA_BUCKET)
  if (!exists) {
    await minioClient.makeBucket(SIGMA_BUCKET, environment.storage.minio.region)
    console.log(`✅ MinIO bucket "${SIGMA_BUCKET}" created`)
    return
  }
  console.log(`✅ MinIO bucket "${SIGMA_BUCKET}" already exists`)
}