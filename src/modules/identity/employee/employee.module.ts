// src/modules/identity/employee/employee.module.ts
import { Elysia } from 'elysia'
import { employeeController } from './controller/employee.controller'

export const employeeModule = new Elysia({ prefix: '/employees' })
  .use(employeeController)