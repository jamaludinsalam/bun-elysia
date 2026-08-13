// src/modules/organization/unit/controller/unit.controller.ts
import { Elysia, t } from 'elysia'
import { UnitService } from '../service/unit.service'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { COMPANY_ADMIN_ROLES } from '../../../../infrastructure/plugins/auth'

export const unitController = new Elysia()
  .decorate('unitService', new UnitService(dataSource))

  .get('/', async ({ query, unitService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'company')
    guardRole(user, COMPANY_ADMIN_ROLES)

    const units = await unitService.findAll(query.company_id as string | undefined)
    return { data: units }
  })

  .get('/:id', async ({ params, unitService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'company')
    guardRole(user, COMPANY_ADMIN_ROLES)

    const unit = await unitService.findById(params.id)
    if (!unit) throw new BusinessError('Unit not found', StatusCode.NotFound)
    return { data: unit }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  .post('/', async ({ body, unitService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'company')
    guardRole(user, COMPANY_ADMIN_ROLES)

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

  .put('/:id', async ({ params, body, unitService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'company')
    guardRole(user, COMPANY_ADMIN_ROLES)

    const unit = await unitService.update(params.id, body)
    if (!unit) throw new BusinessError('Unit not found', StatusCode.NotFound)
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

  .delete('/:id', async ({ params, unitService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'company')
    guardRole(user, COMPANY_ADMIN_ROLES)

    const unit = await unitService.findById(params.id)
    if (!unit) throw new BusinessError('Unit not found', StatusCode.NotFound)

    await unitService.remove(params.id)
    set.status = 204
    return null
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })