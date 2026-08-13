// src/modules/purchasing/purchase-request/controller/purchase-request.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { PurchaseRequestService } from '../service/purchase-request.service'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { PACKMAN_ROLES, COMPANY_ADMIN_ROLES } from '../../../../infrastructure/plugins/auth'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export const purchaseRequestController = new Elysia()
  .decorate('purchaseRequestService', new PurchaseRequestService(dataSource))

  // GET /purchasing/purchase-requests
  .get('/', async ({ query, purchaseRequestService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company.', StatusCode.Forbidden)

    return { data: await purchaseRequestService.findAll(user.company_id, query.status) }
  }, {
    query: t.Object({
      status: t.Optional(t.String())
    })
  })

  // GET /purchasing/purchase-requests/:id
  .get('/:id', async ({ params, purchaseRequestService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)

    return { data: await purchaseRequestService.findById(user.company_id, params.id) }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })

  // POST /purchasing/purchase-requests
  .post('/', async ({ body, purchaseRequestService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company.', StatusCode.Forbidden)

    const pr = await purchaseRequestService.create(user.company_id, user.id, body)
    set.status = 201
    return { data: pr }
  }, {
    body: t.Object({
      supplier_id: t.Optional(t.String({ format: 'uuid' })),
      notes: t.Optional(t.String()),
      items: t.Array(t.Object({
        part_id: t.Optional(t.String({ format: 'uuid' })),
        part_no: t.String({ minLength: 1 }),
        part_name: t.String({ minLength: 1 }),
        unit: t.Optional(t.String()),
        qty: t.Number({ minimum: 1 }),
        unit_price_estimate: t.Optional(t.Number({ minimum: 0 })),
        notes: t.Optional(t.String())
      }))
    })
  })

  // PUT /purchasing/purchase-requests/:id
  .put('/:id', async ({ params, body, purchaseRequestService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)

    return { data: await purchaseRequestService.update(user.company_id, params.id, body) }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) }),
    body: t.Object({
      supplier_id: t.Optional(t.String({ format: 'uuid' })),
      notes: t.Optional(t.String()),
      items: t.Optional(t.Array(t.Object({
        part_id: t.Optional(t.String({ format: 'uuid' })),
        part_no: t.String({ minLength: 1 }),
        part_name: t.String({ minLength: 1 }),
        unit: t.Optional(t.String()),
        qty: t.Number({ minimum: 1 }),
        unit_price_estimate: t.Optional(t.Number({ minimum: 0 })),
        notes: t.Optional(t.String())
      })))
    })
  })

  // POST /purchasing/purchase-requests/:id/submit
  .post('/:id/submit', async ({ params, purchaseRequestService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)

    return { data: await purchaseRequestService.submit(user.company_id, params.id) }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })

  // POST /purchasing/purchase-requests/:id/approve (pimpinan/superadmin)
  .post('/:id/approve', async ({ params, purchaseRequestService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, COMPANY_ADMIN_ROLES)

    return { data: await purchaseRequestService.approve(user.company_id, params.id, user.id) }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })

  // POST /purchasing/purchase-requests/:id/reject (pimpinan/superadmin)
  .post('/:id/reject', async ({ params, purchaseRequestService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, COMPANY_ADMIN_ROLES)

    return { data: await purchaseRequestService.reject(user.company_id, params.id) }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })

  // POST /purchasing/purchase-requests/:id/cancel
  .post('/:id/cancel', async ({ params, purchaseRequestService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)

    return { data: await purchaseRequestService.cancel(user.company_id, params.id) }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })