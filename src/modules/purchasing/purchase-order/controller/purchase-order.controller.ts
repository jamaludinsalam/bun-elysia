// src/modules/purchasing/purchase-order/controller/purchase-order.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { PurchaseOrderService } from '../service/purchase-order.service'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { PACKMAN_ROLES } from '../../../../infrastructure/plugins/auth'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export const purchaseOrderController = new Elysia()
  .decorate('purchaseOrderService', new PurchaseOrderService(dataSource))

  // GET /purchasing/purchase-orders
  .get('/', async ({ query, purchaseOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company.', StatusCode.Forbidden)

    return { data: await purchaseOrderService.findAll(user.company_id, query.status) }
  }, {
    query: t.Object({
      status: t.Optional(t.String())
    })
  })

  // GET /purchasing/purchase-orders/:id
  .get('/:id', async ({ params, purchaseOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)

    return { data: await purchaseOrderService.findById(user.company_id, params.id) }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })

  // POST /purchasing/purchase-orders — dari PR approved ATAU manual
  .post('/', async ({ body, purchaseOrderService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company.', StatusCode.Forbidden)

    const po = await purchaseOrderService.create(user.company_id, user.id, body)
    set.status = 201
    return { data: po }
  }, {
    body: t.Object({
      purchase_request_id: t.Optional(t.String({ format: 'uuid' })),
      supplier_id: t.Optional(t.String({ format: 'uuid' })),
      order_date: t.Optional(t.String()),
      expected_date: t.Optional(t.String()),
      notes: t.Optional(t.String()),
      items: t.Optional(t.Array(t.Object({
        part_id: t.Optional(t.String({ format: 'uuid' })),
        part_no: t.String({ minLength: 1 }),
        part_name: t.String({ minLength: 1 }),
        unit: t.Optional(t.String()),
        qty: t.Number({ minimum: 1 }),
        unit_price: t.Optional(t.Number({ minimum: 0 })),
        notes: t.Optional(t.String())
      })))
    })
  })

  // POST /purchasing/purchase-orders/:id/send
  .post('/:id/send', async ({ params, purchaseOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)

    return { data: await purchaseOrderService.send(user.company_id, params.id) }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })

  // POST /purchasing/purchase-orders/:id/cancel
  .post('/:id/cancel', async ({ params, purchaseOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)

    return { data: await purchaseOrderService.cancel(user.company_id, params.id) }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })