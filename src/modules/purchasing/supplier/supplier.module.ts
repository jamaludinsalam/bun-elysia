// src/modules/purchasing/supplier/supplier.module.ts
import { Elysia } from 'elysia'
import { supplierController } from './controller/supplier.controller'

export const supplierModule = new Elysia({ prefix: '/suppliers' })
  .use(supplierController)  // → /purchasing/suppliers