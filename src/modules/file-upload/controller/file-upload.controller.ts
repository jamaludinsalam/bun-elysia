// src/modules/file-upload/controller/file-upload.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../infrastructure/database/typeorm/postgres'
import { FileUploadService } from '../service/file-upload.service'
import { guardAuth } from '../../../infrastructure/plugins/auth.guard'
import { BusinessError, StatusCode } from '../../../infrastructure/plugins/business-error'
import { environment } from '../../../config/environtment.constant'

export const fileUploadController = new Elysia()
  .decorate('fileUploadService', new FileUploadService(dataSource))

  // POST /uploads/presign
  // Step 1-5: validasi + insert record pending + generate presigned PUT URL.
  .post('/presign', async ({ body, fileUploadService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    if (!user.company_id) {
      throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)
    }

    const result = await fileUploadService.presign({
      filename: body.filename,
      contentType: body.content_type,
      uploadableType: body.uploadable_type,
      uploadableId: body.uploadable_id,
      companyId: user.company_id,
      uploadedBy: user.id,
    })

    set.status = 201
    return { data: result }
  }, {
    body: t.Object({
      filename: t.String({ minLength: 1 }),
      content_type: t.String({ minLength: 1 }),
      uploadable_type: t.String({ minLength: 1 }),
      uploadable_id: t.String({ format: 'uuid' })
    })
  })

  // POST /uploads/:id/confirm
  // Step 8-9: HeadObject di MinIO → verifikasi size & content-type → status active.
  // Scope 'holding' boleh konfirmasi file company mana pun; selain itu harus company yang sama.
  .post('/:id/confirm', async ({ params, fileUploadService, ...ctx }) => {
    const user = await guardAuth(ctx)

    const record = await fileUploadService.confirm(params.id, {
      company_id: user.company_id,
      scope: user.scope,
    })
    return { data: record }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // DELETE /uploads/:id
  // Hapus foto evidence & sejenisnya. Soft-delete (status → inactive) + hapus object MinIO.
  // Scope 'holding' boleh hapus file company mana pun; selain itu harus company yang sama.
  .delete('/:id', async ({ params, fileUploadService, ...ctx }) => {
    const user = await guardAuth(ctx)

    await fileUploadService.remove(params.id, {
      company_id: user.company_id,
      scope: user.scope,
    })
    return null
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // GET /uploads/:id/url
  // Generate presigned GET URL (temporary) untuk display/download file.
  .get('/:id/url', async ({ params, fileUploadService, ...ctx }) => {
    const user = await guardAuth(ctx)

    const { url, record } = await fileUploadService.getPresignedGetUrl(params.id, {
      company_id: user.company_id,
      scope: user.scope,
    })
    return {
      data: {
        url,
        expires_in_seconds: environment.storage.minio.presignedGetExpires,
        file: {
          id: record.id,
          object_key: record.object_key,
          original_filename: record.original_filename,
          content_type: record.content_type,
          size_bytes: record.size_bytes,
        }
      }
    }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // GET /uploads?uploadable_type=invoice_supplier&uploadable_id=...
  // List semua file aktif milik satu entity (dipakai untuk menampilkan lampiran).
  .get('/', async ({ query, fileUploadService, ...ctx }) => {
    const user = await guardAuth(ctx)

    const files = await fileUploadService.findForEntity(query.uploadable_type, query.uploadable_id)
    const filtered = user.scope === 'holding'
      ? files
      : files.filter((f) => f.object_key.split('/')[1] === user.company_id)

    return { data: filtered }
  }, {
    query: t.Object({
      uploadable_type: t.String({ minLength: 1 }),
      uploadable_id: t.String({ format: 'uuid' })
    })
  })