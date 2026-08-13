// src/modules/bengkel/job-standard/controller/job-standard.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { JobStandardService } from '../service/job-standard.service'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { BENGKEL_ROLES, UNIT_SUPERVISOR_ROLES } from '../../../../infrastructure/plugins/auth'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export const jobStandardController = new Elysia()
  .decorate('jobStandardService', new JobStandardService(dataSource))

  // GET /bengkel/job-standards?category=service|part
  .get('/', async ({ query, jobStandardService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const jobs = await jobStandardService.findAll(user.company_id, query.category)
    return { data: jobs }
  }, {
    query: t.Object({
      category: t.Optional(t.Union([t.Literal('service'), t.Literal('part')]))
    })
  })

  // GET /bengkel/job-standards/:id
  .get('/:id', async ({ params, jobStandardService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)

    const job = await jobStandardService.findById(params.id, user.company_id)
    if (!job) throw new BusinessError('Job standard not found', StatusCode.NotFound)
    return { data: job }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /bengkel/job-standards
  .post('/', async ({ body, jobStandardService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, UNIT_SUPERVISOR_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const job = await jobStandardService.create({ ...body, company_id: user.company_id })
    set.status = 201
    return { data: job }
  }, {
    body: t.Object({
      code: t.String({ minLength: 1 }),
      name: t.String({ minLength: 2 }),
      category: t.Union([t.Literal('service'), t.Literal('part')]),
      standard_minutes: t.Integer({ minimum: 1 }),
      unit_price: t.Optional(t.Number({ minimum: 0 }))
    })
  })

  // PUT /bengkel/job-standards/:id
  .put('/:id', async ({ params, body, jobStandardService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, UNIT_SUPERVISOR_ROLES)

    const job = await jobStandardService.update(params.id, user.company_id, body)
    if (!job) throw new BusinessError('Job standard not found', StatusCode.NotFound)
    return { data: job }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      code: t.Optional(t.String({ minLength: 1 })),
      name: t.Optional(t.String({ minLength: 2 })),
      category: t.Optional(t.Union([t.Literal('service'), t.Literal('part')])),
      standard_minutes: t.Optional(t.Integer({ minimum: 1 })),
      unit_price: t.Optional(t.Number({ minimum: 0 })),
      is_active: t.Optional(t.Boolean())
    })
  })

  // DELETE /bengkel/job-standards/:id
  .delete('/:id', async ({ params, jobStandardService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, UNIT_SUPERVISOR_ROLES)

    const deleted = await jobStandardService.remove(params.id, user.company_id)
    if (!deleted) throw new BusinessError('Job standard not found', StatusCode.NotFound)
    set.status = 204
    return null
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })