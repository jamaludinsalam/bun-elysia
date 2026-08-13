// src/modules/bengkel/vehicle/bengkel-vehicle.module.ts
import { Elysia } from 'elysia'
import { vehicleController } from './controller/vehicle.controller'

export const bengkelVehicleModule = new Elysia({ prefix: '/vehicles' })
  .use(vehicleController)  // → /bengkel/vehicles