// src/modules/purchasing/purchasing.module.ts
import { Elysia } from 'elysia'
import { invoiceSupplierModule } from './invoice-supplier/invoice-supplier.module'
import { supplierModule } from './supplier/supplier.module'

export const purchasingModule = new Elysia({ prefix: '/purchasing' })
  .use(invoiceSupplierModule) // → /purchasing/invoices-supplier
  .use(supplierModule)        // → /purchasing/suppliers