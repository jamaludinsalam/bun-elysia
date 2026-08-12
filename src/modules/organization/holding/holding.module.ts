// src/modules/organization/company/holding.module.ts
import { Elysia } from 'elysia'
import { holdingController } from './controller/holding.controller'

export const holdingModule = new Elysia({ prefix: '/holdings' })
  .use(holdingController)