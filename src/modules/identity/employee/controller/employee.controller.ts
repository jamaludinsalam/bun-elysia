// src/modules/identity/employee/controller/employee.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { EmployeeService } from '../service/employee.service'
import { FileUploadService } from '../../../file-upload/service/file-upload.service'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { BENGKEL_ROLES, COMPANY_ADMIN_ROLES, HOLDING_ADMIN_ROLES, UNIT_SUPERVISOR_ROLES } from '../../../../infrastructure/plugins/auth'

export const employeeController = new Elysia()
  .decorate('employeeService', new EmployeeService(dataSource))
  .decorate('fileUploadService', new FileUploadService(dataSource))

  // POST /identity/employees
  .post('/', async ({ body, employeeService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    try {
      const employee = await employeeService.create({
        ...body,
        hire_date: new Date(body.hire_date),
        resignation_date: body.resignation_date ? new Date(body.resignation_date) : undefined
      })
      set.status = 201
      return { data: employee }
    } catch (e: any) {
      if (e instanceof BusinessError) throw e
      throw new BusinessError(e.message, StatusCode.InternalServerError)
    }
  }, {
    body: t.Object({
      user_id: t.String({ format: 'uuid' }),
      full_name: t.String({ minLength: 2 }),
      nik: t.String({ minLength: 15, maxLength: 16 }),
      npwp: t.Optional(t.String()),
      bpjs_kesehatan: t.Optional(t.String()),
      bpjs_ketenagakerjaan: t.Optional(t.String()),
      bank_name: t.Optional(t.String()),
      bank_account_no: t.Optional(t.String()),
      bank_account_holder: t.Optional(t.String()),
      job_position_id: t.Optional(t.String({ format: 'uuid' })),
      job_title: t.Optional(t.String()),
      hire_date: t.String({ format: 'date' }),
      resignation_date: t.Optional(t.String({ format: 'date' }))
    })
  })

  // GET /identity/employees/
  .get('/', async ({ employeeService, fileUploadService, ...ctx }) => {
    const user = await guardAuth(ctx)
    const roleAllowed = [...BENGKEL_ROLES]
    guardScope(user, 'own')
    guardRole(user, roleAllowed)

    const employees = await employeeService.findAll()
    // Sertakan photo_url per employee supaya frontend langsung bisa render foto
    const data = []
    for (const employee of employees) {
      const photoUrl = await fileUploadService.getEntityPhotoUrl('employee_photo', employee.id)
      data.push({ ...employee, photo_url: photoUrl })
    }
    return { data }
  })

  // GET /identity/employees/:id
  .get('/:id', async ({ params, employeeService, fileUploadService, ...ctx }) => {
    const user = await guardAuth(ctx)
    const roleAllowed = [...BENGKEL_ROLES]
    guardScope(user, 'own')
    guardRole(user, roleAllowed)

    const employee = await employeeService.findById(params.id)
    if (!employee) throw new BusinessError('Employee not found', StatusCode.NotFound)

    const photoUrl = await fileUploadService.getEntityPhotoUrl('employee_photo', employee.id)
    return { data: { ...employee, photo_url: photoUrl } }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // PUT /identity/employees/:id/job-position
  .put('/:id/job-position', async ({ params, body, employeeService, ...ctx }) => {
    const user = await guardAuth(ctx)
    const roleAllowed = [...BENGKEL_ROLES]
    guardScope(user, 'own')
    guardRole(user, roleAllowed)

    const employee = await employeeService.updateJobPosition(params.id, body)
    if (!employee) throw new BusinessError('Employee not found', StatusCode.NotFound)
    return { data: employee }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      job_position_id: t.String({ format: 'uuid' }),
      reason: t.Union([t.Literal('promotion'), t.Literal('demotion'), t.Literal('mutation')]),
      notes: t.Optional(t.String())
    })
  })

  // GET /identity/employees/:id/position-history
  .get('/:id/position-history', async ({ params, employeeService, ...ctx }) => {
    const user = await guardAuth(ctx)
    const roleAllowed = [...BENGKEL_ROLES]
    guardScope(user, 'own')
    guardRole(user, roleAllowed)

    const employee = await employeeService.findById(params.id)
    if (!employee) throw new BusinessError('Employee not found', StatusCode.NotFound)
    const history = await employeeService.getPositionHistory(params.id)
    return { data: history }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // ─── Integrasi file-upload: foto profile employee ───
  // Akses: admin holding (upload foto siapa pun) ATAU user yang foto-nya sendiri.

  // POST /identity/employees/:id/photo/presign
  // → presigned PUT URL untuk upload foto langsung ke MinIO.
  // Company di object key di-resolve dari company employee (bukan dari uploader),
  // supaya admin holding bisa upload untuk employee di company mana pun.
  .post('/:id/photo/presign', async ({ params, body, employeeService, fileUploadService, set, ...ctx }) => {
    const user = await guardAuth(ctx)

    const employee = await employeeService.findById(params.id)
    if (!employee) throw new BusinessError('Employee not found', StatusCode.NotFound)

    const isAdmin = user.scope === 'holding' && HOLDING_ADMIN_ROLES.includes(user.role)
    const isOwner = employee.user_id === user.id
    if (!isAdmin && !isOwner) {
      throw new BusinessError('Forbidden. Hanya admin atau pemilik foto yang bisa upload.', StatusCode.Forbidden)
    }

    const companyId = await employeeService.getCompanyId(employee.id)
    const result = await fileUploadService.presign({
      filename: body.filename,
      contentType: body.content_type,
      uploadableType: 'employee_photo',
      uploadableId: employee.id,
      companyId,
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

  // POST /identity/employees/:id/photo/:fileId/confirm
  // → verifikasi HeadObject MinIO, status record jadi 'active'.
  .post('/:id/photo/:fileId/confirm', async ({ params, employeeService, fileUploadService, ...ctx }) => {
    const user = await guardAuth(ctx)

    const employee = await employeeService.findById(params.id)
    if (!employee) throw new BusinessError('Employee not found', StatusCode.NotFound)

    const isAdmin = user.scope === 'holding' && HOLDING_ADMIN_ROLES.includes(user.role)
    const isOwner = employee.user_id === user.id
    if (!isAdmin && !isOwner) {
      throw new BusinessError('Forbidden. Hanya admin atau pemilik foto yang bisa konfirmasi.', StatusCode.Forbidden)
    }

    const companyId = await employeeService.getCompanyId(employee.id)
    const record = await fileUploadService.confirm(params.fileId, { company_id: companyId, scope: 'company' })
    return { data: record }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' }),
      fileId: t.String({ format: 'uuid' })
    })
  })

  // GET /identity/employees/:id/photo/url
  // → presigned GET URL foto profile saat ini (untuk display di frontend).
  .get('/:id/photo/url', async ({ params, employeeService, fileUploadService, ...ctx }) => {
    const user = await guardAuth(ctx)

    const employee = await employeeService.findById(params.id)
    if (!employee) throw new BusinessError('Employee not found', StatusCode.NotFound)

    const isAdmin = user.scope === 'holding' && HOLDING_ADMIN_ROLES.includes(user.role)
    const isOwner = employee.user_id === user.id
    if (!isAdmin && !isOwner) {
      throw new BusinessError('Forbidden. Hanya admin atau pemilik foto yang bisa melihat.', StatusCode.Forbidden)
    }

    const url = await fileUploadService.getEntityPhotoUrl('employee_photo', employee.id)
    return { data: { url } }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })

  // POST /identity/employees/:id/photo/move
  // → pindahkan foto employee saat mutasi ke company lain (copy + delete + update object_key).
  // Dipanggil oleh admin HOLDING setelah role user di-assign ke company baru.
  .post('/:id/photo/move', async ({ params, body, employeeService, fileUploadService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const employee = await employeeService.findById(params.id)
    if (!employee) throw new BusinessError('Employee not found', StatusCode.NotFound)

    const moved = await fileUploadService.moveFilesToCompany('employee_photo', employee.id, body.to_company_id)
    return { data: { moved_count: moved.length, files: moved } }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) }),
    body: t.Object({
      to_company_id: t.String({ format: 'uuid' })
    })
  })