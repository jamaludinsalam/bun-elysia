// src/modules/bengkel/vehicle/controller/vehicle.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { VehicleService } from '../service/vehicle.service'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { BENGKEL_ROLES } from '../../../../infrastructure/plugins/auth'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export const vehicleController = new Elysia()
  .decorate('vehicleService', new VehicleService(dataSource))

  // GET /bengkel/vehicles?customer_id=xxx
  .get('/', async ({ query, vehicleService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const vehicles = await vehicleService.findAll(user.company_id, query.customer_id)
    return { data: vehicles }
  }, {
    query: t.Object({
      customer_id: t.Optional(t.String({ format: 'uuid' }))
    })
  })

  // GET /bengkel/vehicles/:id
  .get('/:id', async ({ params, vehicleService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)

    const vehicle = await vehicleService.findById(params.id, user.company_id)
    if (!vehicle) throw new BusinessError('Vehicle not found', StatusCode.NotFound)
    return { data: vehicle }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /bengkel/vehicles
  .post('/', async ({ body, vehicleService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const vehicle = await vehicleService.create({
      ...body,
      company_id: user.company_id
    })
    set.status = 201
    return { data: vehicle }
  }, {
    body: t.Object({
      customer_id: t.String({ format: 'uuid' }),
      nomor_rangka: t.String({ minLength: 5 }),
      nomor_mesin: t.Optional(t.String()),
      plat_no: t.Optional(t.String()),
      merk: t.Optional(t.String()),
      model: t.Optional(t.String()),
      tahun: t.Optional(t.Number({ minimum: 1900, maximum: 2100 })),
      warna: t.Optional(t.String()),
      kilometer: t.Optional(t.Number({ minimum: 0 }))
    })
  })

  // PUT /bengkel/vehicles/:id
  .put('/:id', async ({ params, body, vehicleService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)

    const vehicle = await vehicleService.update(params.id, user.company_id, body)
    if (!vehicle) throw new BusinessError('Vehicle not found', StatusCode.NotFound)
    return { data: vehicle }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      customer_id: t.Optional(t.String({ format: 'uuid' })),
      nomor_mesin: t.Optional(t.String()),
      plat_no: t.Optional(t.String()),
      merk: t.Optional(t.String()),
      model: t.Optional(t.String()),
      tahun: t.Optional(t.Number({ minimum: 1900, maximum: 2100 })),
      warna: t.Optional(t.String()),
      kilometer: t.Optional(t.Number({ minimum: 0 })),
      is_active: t.Optional(t.Boolean())
    })
  })

  // DELETE /bengkel/vehicles/:id
  .delete('/:id', async ({ params, vehicleService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)

    const deleted = await vehicleService.remove(params.id, user.company_id)
    if (!deleted) throw new BusinessError('Vehicle not found', StatusCode.NotFound)
    set.status = 204
    return null
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })