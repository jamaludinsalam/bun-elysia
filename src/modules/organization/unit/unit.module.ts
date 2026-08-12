// src/modules/organization/company/unit.module.ts
import { Elysia } from 'elysia'
import { unitController } from './controller/unit.controller'

export const unitModule = new Elysia({ prefix: '/units' })
  .use(unitController)