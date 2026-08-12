// src/modules/organization/job-position/job-position.module.ts
import { Elysia } from 'elysia'
import { jobPositionController } from './controller/job-position.controller'

export const jobPositionModule = new Elysia({ prefix: '/job-positions' })
  .use(jobPositionController)