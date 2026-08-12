// src/modules/organization/organization.module.ts
import { Elysia } from 'elysia'
import { jobPositionModule } from './job-position/job-position.module'
import { companyModule } from './company/company.module'
import { holdingModule } from './holding/holding.module'
import { unitModule } from './unit/unit.module'

export const organizationModule = new Elysia({ prefix: '/organization' })
  // Nanti ditambah controller
  .get('/health', () => ({ status: 'organization module ok' }))
  .use(holdingModule)      // → /organization/holdings
  .use(companyModule)      // → /organization/companies
  .use(unitModule)         // → /organization/units
  .use(jobPositionModule)  // → /organization/job-positions