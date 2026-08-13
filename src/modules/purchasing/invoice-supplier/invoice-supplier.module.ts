// src/modules/purchasing/invoice-supplier/invoice-supplier.module.ts
import { Elysia } from 'elysia'
import { invoiceSupplierController } from './controller/invoice-supplier.controller'

export const invoiceSupplierModule = new Elysia({ prefix: '/invoices-supplier' })
  .use(invoiceSupplierController) // → /purchasing/invoices-supplier