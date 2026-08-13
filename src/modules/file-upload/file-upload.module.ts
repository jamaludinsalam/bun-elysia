// src/modules/file-upload/file-upload.module.ts
import { Elysia } from 'elysia'
import dataSource from '../../infrastructure/database/typeorm/postgres'
import { fileUploadController } from './controller/file-upload.controller'
import { startFileUploadCleanupJob } from './jobs/file-upload-cleanup.job'

// Start scheduled cleanup job untuk orphaned files (pending_confirmation expired)
startFileUploadCleanupJob(dataSource)

export const fileUploadModule = new Elysia({ prefix: '/uploads' })
  .use(fileUploadController) // → /uploads/...