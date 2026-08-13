// src/modules/bengkel/service-order/bengkel-service-order.module.ts
import { Elysia } from 'elysia'
import { serviceOrderController } from './controller/service-order.controller'

export const bengkelServiceOrderModule = new Elysia({ prefix: '/service-orders' })
  .use(serviceOrderController)  // → /bengkel/service-orders