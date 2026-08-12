// src/modules/organization/job-position/controller/job-position.controller.ts
import { Elysia, t } from 'elysia'
import { JobPositionService } from '../service/job-position.service'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'

export const jobPositionController = new Elysia()
  .decorate('jobPositionService', new JobPositionService(dataSource))

  // GET /organization/job-positions
  .get('/', async ({ query, jobPositionService }) => {
    const positions = await jobPositionService.findAll(query.company_id as string | undefined)
    return { data: positions }
  })

  // GET /organization/job-positions/hierarchy
  .get('/hierarchy', async ({ query, jobPositionService }) => {
    const tree = await jobPositionService.findHierarchy(query.company_id as string | undefined)
    return { data: tree }
  })

  // GET /organization/job-positions/:id
  .get('/:id', async ({ params, jobPositionService, set }) => {
    const position = await jobPositionService.findById(params.id)
    if (!position) {
      set.status = 404
      return { error: 'Job position not found' }
    }
    return { data: position }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /organization/job-positions
  .post('/', async ({ body, jobPositionService, set }) => {
    const existing = await jobPositionService.findByCode(body.code)
    if (existing) {
      set.status = 409
      return { error: 'Code already exists' }
    }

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
  .put('/:id', async ({ params, body, jobPositionService, set }) => {
    const position = await jobPositionService.update(params.id, body)
    if (!position) {
      set.status = 404
      return { error: 'Job position not found' }
    }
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
  .delete('/:id', async ({ params, jobPositionService, set }) => {
    const position = await jobPositionService.findById(params.id)
    if (!position) {
      set.status = 404
      return { error: 'Job position not found' }
    }

    await jobPositionService.remove(params.id)
    set.status = 204
    return null
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })