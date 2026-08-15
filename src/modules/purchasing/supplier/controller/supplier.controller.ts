// src/modules/purchasing/supplier/controller/supplier.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { SupplierService } from '../service/supplier.service'
import { guardAuth, guardScope, guardPermission } from '../../../../infrastructure/plugins/auth.guard'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export const supplierController = new Elysia()
  .decorate('supplierService', new SupplierService(dataSource))

  // GET /purchasing/suppliers
  .get('/', async ({ query, supplierService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'supplier', 'read', 'own', dataSource)

    // pimpinan_holding: lihat semua supplier lintas company
    if (user.scope === 'holding') {
      return { data: await supplierService.findAllAll(query.search) }
    }

    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)
    return { data: await supplierService.findAll(user.company_id, query.search) }
  }, {
    query: t.Object({
      search: t.Optional(t.String())
    })
  })

  // GET /purchasing/suppliers/:id
  .get('/:id', async ({ params, supplierService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'supplier', 'read', 'own', dataSource)

    const supplier = user.scope === 'holding'
      ? await supplierService.findByIdAll(params.id)
      : await supplierService.findById(params.id, user.company_id!)
    if (!supplier) throw new BusinessError('Supplier tidak ditemukan', StatusCode.NotFound)
    return { data: supplier }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })

  // POST /purchasing/suppliers
  .post('/', async ({ body, supplierService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'supplier', 'create', 'own', dataSource)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const supplier = await supplierService.create({ ...body, company_id: user.company_id })
    set.status = 201
    return { data: supplier }
  }, {
    body: t.Object({
      code: t.String({ minLength: 1 }),
      name: t.String({ minLength: 2 }),
      contact_person: t.Optional(t.String()),
      phone: t.Optional(t.String()),
      email: t.Optional(t.String({ format: 'email' })),
      address: t.Optional(t.String()),
      npwp: t.Optional(t.String())
    })
  })

  // PUT /purchasing/suppliers/:id
  .put('/:id', async ({ params, body, supplierService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'supplier', 'update', 'own', dataSource)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const supplier = await supplierService.update(params.id, user.company_id, body)
    if (!supplier) throw new BusinessError('Supplier tidak ditemukan', StatusCode.NotFound)
    return { data: supplier }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) }),
    body: t.Object({
      code: t.Optional(t.String({ minLength: 1 })),
      name: t.Optional(t.String({ minLength: 2 })),
      contact_person: t.Optional(t.String()),
      phone: t.Optional(t.String()),
      email: t.Optional(t.String({ format: 'email' })),
      address: t.Optional(t.String()),
      npwp: t.Optional(t.String()),
      is_active: t.Optional(t.Boolean())
    })
  })

  // DELETE /purchasing/suppliers/:id
  .delete('/:id', async ({ params, supplierService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'supplier', 'delete', 'own', dataSource)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const deleted = await supplierService.remove(params.id, user.company_id)
    if (!deleted) throw new BusinessError('Supplier tidak ditemukan', StatusCode.NotFound)
    set.status = 204
    return null
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })

  // ─── Price List ───

  // GET /purchasing/suppliers/:id/prices
  .get('/:id/prices', async ({ params, supplierService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'supplier_price', 'read', 'own', dataSource)

    const prices = user.scope === 'holding'
      ? await supplierService.listPricesAll(params.id)
      : await supplierService.listPrices(params.id, user.company_id!)
    return { data: prices }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })

  // POST /purchasing/suppliers/:id/prices
  .post('/:id/prices', async ({ params, body, supplierService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'supplier_price', 'create', 'own', dataSource)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const price = await supplierService.createPrice({ ...body, supplier_id: params.id, company_id: user.company_id })
    set.status = 201
    return { data: price }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) }),
    body: t.Object({
      part_id: t.Optional(t.String({ format: 'uuid' })),
      part_no: t.Optional(t.String()),
      part_name: t.String({ minLength: 2 }),
      unit: t.Optional(t.String()),
      unit_price: t.Number({ minimum: 0 }),
      valid_from: t.Optional(t.String()),
      valid_to: t.Optional(t.String())
    })
  })

  // PUT /purchasing/suppliers/:id/prices/:priceId
  .put('/:id/prices/:priceId', async ({ params, body, supplierService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'supplier_price', 'update', 'own', dataSource)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const price = await supplierService.updatePrice(params.priceId, params.id, user.company_id, body, user.id)
    if (!price) throw new BusinessError('Harga tidak ditemukan', StatusCode.NotFound)
    return { data: price }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }), priceId: t.String({ format: 'uuid' }) }),
    body: t.Object({
      part_id: t.Optional(t.String({ format: 'uuid' })),
      part_no: t.Optional(t.String()),
      part_name: t.Optional(t.String({ minLength: 2 })),
      unit: t.Optional(t.String()),
      unit_price: t.Optional(t.Number({ minimum: 0 })),
      valid_from: t.Optional(t.String()),
      valid_to: t.Optional(t.String()),
      is_active: t.Optional(t.Boolean())
    })
  })

  // DELETE /purchasing/suppliers/:id/prices/:priceId
  .delete('/:id/prices/:priceId', async ({ params, supplierService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'supplier_price', 'delete', 'own', dataSource)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const deleted = await supplierService.removePrice(params.priceId, params.id, user.company_id)
    if (!deleted) throw new BusinessError('Harga tidak ditemukan', StatusCode.NotFound)
    set.status = 204
    return null
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }), priceId: t.String({ format: 'uuid' }) })
  })

  // GET /purchasing/suppliers/:id/prices/history
  .get('/:id/prices/history', async ({ params, supplierService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'supplier_price', 'read', 'own', dataSource)

    const history = user.scope === 'holding'
      ? await supplierService.priceHistoryAll(params.id)
      : await supplierService.priceHistory(params.id, user.company_id!)
    return { data: history }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })