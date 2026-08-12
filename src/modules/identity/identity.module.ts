// src/modules/identity/identity.module.ts
import { Elysia } from 'elysia'
import { userController } from './user/controller/user.controller'
import { authController } from './auth/controller/auth.controller'

export const identityModule = new Elysia({ prefix: '/identity' })
  .use(userController)   // → /identity/users
  .use(authController)   // → /identity/auth