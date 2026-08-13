// src/modules/bengkel/bengkel.module.ts
import { Elysia } from 'elysia'
import { customerController } from './customer/controller/customer.controller'
import { vehicleController } from './vehicle/controller/vehicle.controller'
import { bengkelVehicleModule } from './vehicle/bengkel-vehicle.module'
import { bengkelCustomerModule } from './customer/bengkel-costumer.module'
import { bengkelServiceOrderModule } from './service-order/bengkel-service-order.module'

export const bengkelModule = new Elysia({ prefix: '/bengkel' })
  .use(bengkelCustomerModule)      // → /bengkel/customers
  .use(bengkelVehicleModule)       // → /bengkel/vehicles
  .use(bengkelServiceOrderModule)  // → /bengkel/service-orders