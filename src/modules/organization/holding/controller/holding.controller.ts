// src/modules/organization/holding/controller/holding.controller.ts
import { Elysia, t } from 'elysia'
import { HoldingService } from '../service/holding.service'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { HOLDING_ADMIN_ROLES } from '../../../../infrastructure/plugins/auth'

export const holdingController = new Elysia()
  .decorate('holdingService', new HoldingService(dataSource))

  .get('/', async ({ holdingService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const holdings = await holdingService.findAll()
    return { data: holdings }
  })

  .get('/:id', async ({ params, holdingService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const holding = await holdingService.findById(params.id)
    if (!holding) throw new BusinessError('Holding not found', StatusCode.NotFound)
    return { data: holding }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  .post('/', async ({ body, holdingService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const existing = await holdingService.findByCode(body.code)
    if (existing) throw new BusinessError('Holding code already exists', StatusCode.Conflict)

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

  .put('/:id', async ({ params, body, holdingService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const holding = await holdingService.update(params.id, body)
    if (!holding) throw new BusinessError('Holding not found', StatusCode.NotFound)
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

  .delete('/:id', async ({ params, holdingService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const holding = await holdingService.findById(params.id)
    if (!holding) throw new BusinessError('Holding not found', StatusCode.NotFound)

    await holdingService.remove(params.id)
    set.status = 204
    return null
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })