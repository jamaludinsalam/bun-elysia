// src/modules/identity/auth/auth.module.ts
import { Elysia } from 'elysia'
import { authController } from './controller/auth.controller'

export const authModule = new Elysia({ prefix: '/auth' })
  .use(authController)  