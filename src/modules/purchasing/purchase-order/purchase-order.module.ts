// src/modules/purchasing/purchase-order/purchase-order.module.ts
import { Elysia } from 'elysia'
import { purchaseOrderController } from './controller/purchase-order.controller'

export const purchaseOrderModule = new Elysia({ prefix: '/purchase-orders' })
  .use(purchaseOrderController)