// src/modules/bengkel/stock-part/controller/stock-part.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { StockPartService } from '../service/stock-part.service'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { BENGKEL_ROLES, PACKMAN_ROLES } from '../../../../infrastructure/plugins/auth'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

// Baca stok: role bengkel + packman (packman kelola stok)
const STOCK_READ_ROLES = [...BENGKEL_ROLES, ...PACKMAN_ROLES.filter((r) => !BENGKEL_ROLES.includes(r))]

export const stockPartController = new Elysia()
  .decorate('stockPartService', new StockPartService(dataSource))

  // GET /bengkel/stock-parts?search=&low_stock=true
  .get('/', async ({ query, stockPartService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, STOCK_READ_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const parts = await stockPartService.findAll(user.company_id, query.search, query.low_stock)
    return { data: parts }
  }, {
    query: t.Object({
      search: t.Optional(t.String()),
      low_stock: t.Optional(t.Boolean())
    })
  })

  // GET /bengkel/stock-parts/:id
  .get('/:id', async ({ params, stockPartService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, STOCK_READ_ROLES)

    const part = await stockPartService.findById(params.id, user.company_id)
    if (!part) throw new BusinessError('Part not found', StatusCode.NotFound)
    return { data: part }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // GET /bengkel/stock-parts/:id/movements
  .get('/:id/movements', async ({ params, stockPartService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, STOCK_READ_ROLES)

    const movements = await stockPartService.findMovements(params.id, user.company_id)
    return { data: movements }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /bengkel/stock-parts
  .post('/', async ({ body, stockPartService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const part = await stockPartService.create({ ...body, company_id: user.company_id })
    set.status = 201
    return { data: part }
  }, {
    body: t.Object({
      part_no: t.String({ minLength: 1 }),
      name: t.String({ minLength: 2 }),
      category: t.Optional(t.String()),
      unit: t.Optional(t.String()),
      initial_stock: t.Optional(t.Integer({ minimum: 0 })),
      min_stock: t.Optional(t.Integer({ minimum: 0 })),
      purchase_price: t.Optional(t.Number({ minimum: 0 })),
      selling_price: t.Optional(t.Number({ minimum: 0 })),
      location: t.Optional(t.String())
    })
  })

  // PUT /bengkel/stock-parts/:id
  .put('/:id', async ({ params, body, stockPartService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)

    const part = await stockPartService.update(params.id, user.company_id, body)
    if (!part) throw new BusinessError('Part not found', StatusCode.NotFound)
    return { data: part }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      part_no: t.Optional(t.String({ minLength: 1 })),
      name: t.Optional(t.String({ minLength: 2 })),
      category: t.Optional(t.String()),
      unit: t.Optional(t.String()),
      min_stock: t.Optional(t.Integer({ minimum: 0 })),
      purchase_price: t.Optional(t.Number({ minimum: 0 })),
      selling_price: t.Optional(t.Number({ minimum: 0 })),
      location: t.Optional(t.String()),
      is_active: t.Optional(t.Boolean())
    })
  })

  // DELETE /bengkel/stock-parts/:id
  .delete('/:id', async ({ params, stockPartService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)

    const deleted = await stockPartService.remove(params.id, user.company_id)
    if (!deleted) throw new BusinessError('Part not found', StatusCode.NotFound)
    set.status = 204
    return null
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /bengkel/stock-parts/:id/stock-in
  .post('/:id/stock-in', async ({ params, body, stockPartService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)

    const part = await stockPartService.stockIn(params.id, user.company_id, body, user.id)
    set.status = 201
    return { data: part }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      qty: t.Integer({ minimum: 1 }),
      reason: t.Optional(t.Union([
        t.Literal('purchase_received'),
        t.Literal('adjustment'),
        t.Literal('return'),
        t.Literal('initial_stock')
      ])),
      reference_type: t.Optional(t.String()),
      reference_id: t.Optional(t.String({ format: 'uuid' })),
      notes: t.Optional(t.String())
    })
  })

  // POST /bengkel/stock-parts/:id/stock-out
  .post('/:id/stock-out', async ({ params, body, stockPartService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)

    const part = await stockPartService.stockOut(params.id, user.company_id, body, user.id)
    set.status = 201
    return { data: part }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      qty: t.Integer({ minimum: 1 }),
      reason: t.Optional(t.Union([
        t.Literal('service_order_used'),
        t.Literal('adjustment'),
        t.Literal('return')
      ])),
      reference_type: t.Optional(t.String()),
      reference_id: t.Optional(t.String({ format: 'uuid' })),
      notes: t.Optional(t.String())
    })
  })