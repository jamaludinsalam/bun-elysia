// src/modules/organization/company/controller/holding.controller.ts
import { Elysia, t } from 'elysia'
import { HoldingService } from '../service/holding.service'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'

export const holdingController = new Elysia()
  .decorate('holdingService', new HoldingService(dataSource))

  .get('/', async ({ holdingService }) => {
    const holdings = await holdingService.findAll()
    return { data: holdings }
  })

  .get('/:id', async ({ params, holdingService, set }) => {
    const holding = await holdingService.findById(params.id)
    if (!holding) {
      set.status = 404
      return { error: 'Holding not found' }
    }
    return { data: holding }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  .post('/', async ({ body, holdingService, set }) => {
    const existing = await holdingService.findByCode(body.code)
    if (existing) {
      set.status = 409
      return { error: 'Holding code already exists' }
    }

    const holding = await holdingService.create(body)
    set.status = 201
    return { data: holding }
  }, {
    body: t.Object({
      name: t.String({ minLength: 2 }),
      code: t.String({ minLength: 1, maxLength: 20 }),
      address: t.Optional(t.String()),
      phone: t.Optional(t.String({ maxLength: 50 }))
    })
  })

  .put('/:id', async ({ params, body, holdingService, set }) => {
    const holding = await holdingService.update(params.id, body)
    if (!holding) {
      set.status = 404
      return { error: 'Holding not found' }
    }
    return { data: holding }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      name: t.Optional(t.String()),
      code: t.Optional(t.String()),
      address: t.Optional(t.String()),
      phone: t.Optional(t.String()),
      is_active: t.Optional(t.Boolean())
    })
  })

  .delete('/:id', async ({ params, holdingService, set }) => {
    const holding = await holdingService.findById(params.id)
    if (!holding) {
      set.status = 404
      return { error: 'Holding not found' }
    }

    await holdingService.remove(params.id)
    set.status = 204
    return null
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })