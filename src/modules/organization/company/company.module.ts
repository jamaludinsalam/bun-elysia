// src/modules/organization/company/company.module.ts
import { Elysia } from 'elysia'
import { companyController } from './controller/company.controller'

export const companyModule = new Elysia({ prefix: '/companies' })
  .use(companyController)