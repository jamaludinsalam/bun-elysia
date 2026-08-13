// src/modules/bengkel/job-standard/bengkel-job-standard.module.ts
import { Elysia } from 'elysia'
import { jobStandardController } from './controller/job-standard.controller'

export const bengkelJobStandardModule = new Elysia({ prefix: '/job-standards' })
  .use(jobStandardController)  // → /bengkel/job-standards