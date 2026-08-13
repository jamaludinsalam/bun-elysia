// src/modules/file-upload/jobs/file-upload-cleanup.job.ts
import { DataSource } from 'typeorm'
import { FileUploadService } from '../service/file-upload.service'
import { environment } from '../../../config/environtment.constant'

/**
 * Scheduled job sederhana (setInterval) untuk membersihkan orphaned files:
 * record `pending_confirmation` yang umurnya melebihi batas (default 1 jam)
 * — client sukses PUT ke MinIO tapi tidak pernah konfirmasi ke backend.
 *
 * Menjalankan cleanup tiap 10 menit. Aman: idempotent & menangkap error sendiri.
 */
export function startFileUploadCleanupJob(dataSource: DataSource): void {
  const service = new FileUploadService(dataSource)
  const intervalMs = 10 * 60 * 1000 // 10 menit
  const thresholdHours = environment.storage.minio.pendingCleanupAfterHours

  console.log(
    `[file-upload-cleanup] Job dimulai. Interval 10 menit, cleanup pending_confirmation > ${thresholdHours} jam.`
  )

  const run = async () => {
    try {
      const cleaned = await service.cleanupExpiredPending()
      if (cleaned > 0) {
        console.log(`[file-upload-cleanup] ${cleaned} upload pending kadaluarsa telah dibersihkan`)
      }
    } catch (error) {
      console.error('[file-upload-cleanup] Error saat menjalankan cleanup:', error)
    }
  }

  // Jalankan sekali saat boot, lalu rutin per interval
  run()
  const timer = setInterval(run, intervalMs)

  // Jangan blokir proses shutdown
  if (typeof timer.unref === 'function') timer.unref()
}