// src/modules/organization/company/controller/company.controller.ts
import { Elysia, t } from 'elysia'
import { CompanyService } from '../service/company.service'
import { FileUploadService } from '../../../file-upload/service/file-upload.service'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { COMPANY_ADMIN_ROLES, HOLDING_ADMIN_ROLES } from '../../../../infrastructure/plugins/auth'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

/** Pastikan company bisa diakses oleh scope user (holding → semua, company → miliknya). */
async function assertCompanyAccess(user: { id: string; company_id?: string | null; scope: string }, companyId: string): Promise<void> {
  if (user.scope === 'holding') return
  if (user.company_id !== companyId) {
    throw new BusinessError('Forbidden. Hanya company milik sendiri yang bisa diakses.', StatusCode.Forbidden)
  }
}

export const companyController = new Elysia()
  .decorate('companyService', new CompanyService(dataSource))
  .decorate('fileUploadService', new FileUploadService(dataSource))

  // GET /organization/companies
  .get('/', async ({ companyService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'company')
    guardRole(user, COMPANY_ADMIN_ROLES)

    if (user.scope === 'holding') {
      const companies = await companyService.findAll()
      return { data: companies }
    }

    if (user.scope === 'company') {
      const company = await companyService.findById(user.company_id)
      return { data: company ? [company] : [] }
    }

    return { data: [] }
  })

  // GET /organization/companies/:id
  .get('/:id', async ({ params, companyService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'company')
    guardRole(user, COMPANY_ADMIN_ROLES)

    const company = await companyService.findById(params.id)
    if (!company) throw new BusinessError('Company not found', StatusCode.NotFound)
    return { data: company }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /organization/companies
  .post('/', async ({ body, companyService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const existing = await companyService.findByCode(body.code)
    if (existing) throw new BusinessError('Company code already exists', StatusCode.Conflict)

    const company = await companyService.create(body)
    set.status = 201
    return { data: company }
  }, {
    body: t.Object({
      holding_id: t.String({ format: 'uuid' }),
      name: t.String({ minLength: 2 }),
      code: t.String({ minLength: 1, maxLength: 20 }),
      type: t.Optional(t.String({ default: 'bengkel' })),
      address: t.Optional(t.String())
    })
  })

  // PUT /organization/companies/:id
  .put('/:id', async ({ params, body, companyService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const company = await companyService.update(params.id, body)
    if (!company) throw new BusinessError('Company not found', StatusCode.NotFound)
    return { data: company }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      name: t.Optional(t.String()),
      code: t.Optional(t.String()),
      type: t.Optional(t.String()),
      address: t.Optional(t.String()),
      is_active: t.Optional(t.Boolean())
    })
  })

  // DELETE /organization/companies/:id
  .delete('/:id', async ({ params, companyService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const company = await companyService.findById(params.id)
    if (!company) throw new BusinessError('Company not found', StatusCode.NotFound)

    await companyService.remove(params.id)
    set.status = 204
    return null
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // ─── Logo company (integrasi file-upload MinIO) ───
  // Akses: scope company+ (holding → semua company; company → company-nya sendiri).

  // POST /organization/companies/:id/logo/presign
  .post('/:id/logo/presign', async ({ params, body, companyService, fileUploadService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'company')
    guardRole(user, COMPANY_ADMIN_ROLES)

    const company = await companyService.findById(params.id)
    if (!company) throw new BusinessError('Company not found', StatusCode.NotFound)
    await assertCompanyAccess(user, params.id)

    const result = await fileUploadService.presign({
      filename: body.filename,
      contentType: body.content_type,
      uploadableType: 'company_logo',
      uploadableId: company.id,
      companyId: company.id,
      uploadedBy: user.id,
    })
    set.status = 201
    return { data: result }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) }),
    body: t.Object({
      filename: t.String({ minLength: 1 }),
      content_type: t.String({ minLength: 1 })
    })
  })

  // POST /organization/companies/:id/logo/:fileId/confirm
  .post('/:id/logo/:fileId/confirm', async ({ params, companyService, fileUploadService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'company')
    guardRole(user, COMPANY_ADMIN_ROLES)

    const company = await companyService.findById(params.id)
    if (!company) throw new BusinessError('Company not found', StatusCode.NotFound)
    await assertCompanyAccess(user, params.id)

    // Verifikasi HeadObject MinIO (size + content-type via whitelist konteks).
    // Actor: holding → scope holding; company → company id pemilik logo (company.id).
    const actor = user.scope === 'holding'
      ? { company_id: company.id, scope: 'holding' }
      : { company_id: company.id, scope: 'company' }
    const record = await fileUploadService.confirm(params.fileId, actor)

    // Supersede logo lama → di-cleanup job file-upload-cleanup.
    await fileUploadService.supersedeEntityFiles('company_logo', company.id, record.id)

    const updated = await companyService.setLogoUrl(company.id, record.object_key)
    return { data: { logo_url: updated?.logo_url ?? null } }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' }),
      fileId: t.String({ format: 'uuid' })
    })
  })

  // GET /organization/companies/:id/logo/url
  .get('/:id/logo/url', async ({ params, companyService, fileUploadService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'company')
    guardRole(user, COMPANY_ADMIN_ROLES)

    const company = await companyService.findById(params.id)
    if (!company) throw new BusinessError('Company not found', StatusCode.NotFound)
    await assertCompanyAccess(user, params.id)

    if (!company.logo_url) return { data: { url: null } }

    const url = await fileUploadService.getEntityPhotoUrl('company_logo', company.id)
    return { data: { url } }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })

  // DELETE /organization/companies/:id/logo
  .delete('/:id/logo', async ({ params, companyService, fileUploadService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'company')
    guardRole(user, COMPANY_ADMIN_ROLES)

    const company = await companyService.findById(params.id)
    if (!company) throw new BusinessError('Company not found', StatusCode.NotFound)
    await assertCompanyAccess(user, params.id)

    if (company.logo_url) {
      // Tandai logo aktif sebagai superseded → dibersihkan oleh job cleanup.
      await fileUploadService.supersedeEntityFiles('company_logo', company.id, '')
    }
    await companyService.clearLogoUrl(company.id)
    return { data: { logo_url: null } }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })