// src/modules/organization/company/controller/unit.controller.ts
import { Elysia, t } from 'elysia'
import { UnitService } from '../service/unit.service'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'

export const unitController = new Elysia()
  .decorate('unitService', new UnitService(dataSource))

  .get('/', async ({ query, unitService }) => {
    const units = await unitService.findAll(query.company_id as string | undefined)
    return { data: units }
  })

  .get('/:id', async ({ params, unitService, set }) => {
    const unit = await unitService.findById(params.id)
    if (!unit) {
      set.status = 404
      return { error: 'Unit not found' }
    }
    return { data: unit }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  .post('/', async ({ body, unitService, set }) => {
    const unit = await unitService.create(body)
    set.status = 201
    return { data: unit }
  }, {
    body: t.Object({
      company_id: t.String({ format: 'uuid' }),
      name: t.String({ minLength: 2 }),
      code: t.Optional(t.String({ maxLength: 50 })),
      address: t.Optional(t.String())
    })
  })

  .put('/:id', async ({ params, body, unitService, set }) => {
    const unit = await unitService.update(params.id, body)
    if (!unit) {
      set.status = 404
      return { error: 'Unit not found' }
    }
    return { data: unit }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      name: t.Optional(t.String()),
      code: t.Optional(t.String()),
      address: t.Optional(t.String()),
      is_active: t.Optional(t.Boolean())
    })
  })

  .delete('/:id', async ({ params, unitService, set }) => {
    const unit = await unitService.findById(params.id)
    if (!unit) {
      set.status = 404
      return { error: 'Unit not found' }
    }

    await unitService.remove(params.id)
    set.status = 204
    return null
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })