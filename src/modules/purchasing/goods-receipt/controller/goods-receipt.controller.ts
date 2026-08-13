// src/modules/purchasing/goods-receipt/controller/goods-receipt.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { GoodsReceiptService } from '../service/goods-receipt.service'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { PACKMAN_ROLES } from '../../../../infrastructure/plugins/auth'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export const goodsReceiptController = new Elysia()
  .decorate('goodsReceiptService', new GoodsReceiptService(dataSource))

  // GET /purchasing/goods-receipts
  .get('/', async ({ goodsReceiptService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company.', StatusCode.Forbidden)

    return { data: await goodsReceiptService.findAll(user.company_id) }
  })

  // GET /purchasing/goods-receipts/:id
  .get('/:id', async ({ params, goodsReceiptService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)

    return { data: await goodsReceiptService.findById(user.company_id, params.id) }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })

  // POST /purchasing/goods-receipts — terima barang dari PO, auto stock-in
  .post('/', async ({ body, goodsReceiptService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, PACKMAN_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company.', StatusCode.Forbidden)

    const grn = await goodsReceiptService.create(user.company_id, user.id, body)
    set.status = 201
    return { data: grn }
  }, {
    body: t.Object({
      notes: t.Optional(t.String()),
      items: t.Array(t.Object({
        purchase_order_item_id: t.String({ format: 'uuid' }),
        qty_received: t.Number({ minimum: 1 })
      }))
    })
  })