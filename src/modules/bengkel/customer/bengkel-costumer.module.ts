// src/modules/bengkel/customer/bengkel-customer.module.ts
import { Elysia } from 'elysia'
import { customerController } from './controller/customer.controller'

export const bengkelCustomerModule = new Elysia({ prefix: '/customers' })
  .use(customerController)  // → /bengkel/customers