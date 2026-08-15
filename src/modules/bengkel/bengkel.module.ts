// src/modules/bengkel/bengkel.module.ts
import { Elysia } from 'elysia'
import { customerController } from './customer/controller/customer.controller'
import { vehicleController } from './vehicle/controller/vehicle.controller'
import { bengkelVehicleModule } from './vehicle/bengkel-vehicle.module'
import { bengkelCustomerModule } from './customer/bengkel-costumer.module'
import { bengkelServiceOrderModule } from './service-order/bengkel-service-order.module'
import { bengkelJobStandardModule } from './job-standard/bengkel-job-standard.module'
import { bengkelStockPartModule } from './stock-part/bengkel-stock-part.module'
import { bengkelInvoiceCustomerModule } from './invoice-customer/bengkel-invoice-customer.module'
import { bengkelSuratJalanModule } from './surat-jalan/bengkel-surat-jalan.module'
import { bengkelChecklistTemplateModule } from './checklist-template/bengkel-checklist-template.module'

export const bengkelModule = new Elysia({ prefix: '/bengkel' })
  .use(bengkelCustomerModule)      // → /bengkel/customers
  .use(bengkelVehicleModule)       // → /bengkel/vehicles
  .use(bengkelServiceOrderModule)  // → /bengkel/service-orders
  .use(bengkelJobStandardModule)   // → /bengkel/job-standards
  .use(bengkelStockPartModule)     // → /bengkel/stock-parts
  .use(bengkelInvoiceCustomerModule) // → /bengkel/invoices-customer
  .use(bengkelSuratJalanModule)    // → /bengkel/surat-jalan
  .use(bengkelChecklistTemplateModule) // → /bengkel/checklist-templates