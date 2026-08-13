// src/modules/organization/job-position/controller/job-position.controller.ts
import { Elysia, t } from 'elysia'
import { JobPositionService } from '../service/job-position.service'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { HOLDING_ADMIN_ROLES } from '../../../../infrastructure/plugins/auth'

export const jobPositionController = new Elysia()
  .decorate('jobPositionService', new JobPositionService(dataSource))

  // GET /organization/job-positions
  .get('/', async ({ query, jobPositionService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const positions = await jobPositionService.findAll(query.company_id as string | undefined)
    return { data: positions }
  })

  // GET /organization/job-positions/hierarchy
  .get('/hierarchy', async ({ query, jobPositionService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const tree = await jobPositionService.findHierarchy(query.company_id as string | undefined)
    return { data: tree }
  })

  // GET /organization/job-positions/:id
  .get('/:id', async ({ params, jobPositionService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const position = await jobPositionService.findById(params.id)
    if (!position) throw new BusinessError('Job position not found', StatusCode.NotFound)
    return { data: position }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /organization/job-positions
  .post('/', async ({ body, jobPositionService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const existing = await jobPositionService.findByCode(body.code)
    if (existing) throw new BusinessError('Code already exists', StatusCode.Conflict)

    const position = await jobPositionService.create(body)
    set.status = 201
    return { data: position }
  }, {
    body: t.Object({
      company_id: t.Optional(t.String({ format: 'uuid' })),
      name: t.String({ minLength: 2 }),
      code: t.String({ minLength: 1, maxLength: 20 }),
      department: t.Optional(t.String()),
      level: t.Optional(t.Number({ minimum: 0, maximum: 10 })),
      parent_id: t.Optional(t.Nullable(t.String({ format: 'uuid' }))),
      description: t.Optional(t.String())
    })
  })

  // PUT /organization/job-positions/:id
  .put('/:id', async ({ params, body, jobPositionService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const position = await jobPositionService.update(params.id, body)
    if (!position) throw new BusinessError('Job position not found', StatusCode.NotFound)
    return { data: position }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      name: t.Optional(t.String()),
      code: t.Optional(t.String()),
      department: t.Optional(t.String()),
      level: t.Optional(t.Number()),
      parent_id: t.Optional(t.Nullable(t.String({ format: 'uuid' }))),
      description: t.Optional(t.String()),
      is_active: t.Optional(t.Boolean())
    })
  })

  // DELETE /organization/job-positions/:id
  .delete('/:id', async ({ params, jobPositionService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const position = await jobPositionService.findById(params.id)
    if (!position) throw new BusinessError('Job position not found', StatusCode.NotFound)

    await jobPositionService.remove(params.id)
    set.status = 204
    return null
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })