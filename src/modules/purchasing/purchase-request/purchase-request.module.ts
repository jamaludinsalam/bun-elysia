// src/modules/purchasing/purchase-request/purchase-request.module.ts
import { Elysia } from 'elysia'
import { purchaseRequestController } from './controller/purchase-request.controller'

export const purchaseRequestModule = new Elysia({ prefix: '/purchase-requests' })
  .use(purchaseRequestController)