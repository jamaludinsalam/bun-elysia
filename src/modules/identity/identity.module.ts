// src/modules/identity/identity.module.ts
import { Elysia } from 'elysia'
import { employeeModule } from './employee/employee.module'
import { authModule } from './auth/auth.module'
import { userModule } from './user/user.module'

export const identityModule = new Elysia({ prefix: '/identity' })
  .use(userModule)        // → /identity/users
  .use(authModule)        // → /identity/auth
  .use(employeeModule)    // → /identity/employees