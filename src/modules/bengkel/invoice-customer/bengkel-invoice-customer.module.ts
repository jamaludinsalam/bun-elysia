// src/modules/bengkel/invoice-customer/bengkel-invoice-customer.module.ts
import { Elysia } from 'elysia'
import { invoiceCustomerController } from './controller/invoice-customer.controller'

export const bengkelInvoiceCustomerModule = new Elysia({ prefix: '/invoices-customer' })
  .use(invoiceCustomerController)  // → /bengkel/invoices-customer