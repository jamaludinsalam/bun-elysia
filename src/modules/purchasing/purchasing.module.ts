// src/modules/purchasing/purchasing.module.ts
import { Elysia } from 'elysia'
import { invoiceSupplierModule } from './invoice-supplier/invoice-supplier.module'
import { supplierModule } from './supplier/supplier.module'
import { purchaseRequestModule } from './purchase-request/purchase-request.module'
import { purchaseOrderModule } from './purchase-order/purchase-order.module'
import { goodsReceiptModule } from './goods-receipt/goods-receipt.module'

export const purchasingModule = new Elysia({ prefix: '/purchasing' })
  .use(invoiceSupplierModule)   // → /purchasing/invoices-supplier
  .use(supplierModule)          // → /purchasing/suppliers
  .use(purchaseRequestModule)   // → /purchasing/purchase-requests
  .use(purchaseOrderModule)     // → /purchasing/purchase-orders
  .use(goodsReceiptModule)      // → /purchasing/goods-receipts