// src/modules/authorization/authorization.module.ts
import { Elysia } from 'elysia'
import { roleController } from './role/controller/role.controller'
import { permissionController } from './role/controller/permission.controller'

export const authorizationModule = new Elysia({ prefix: '/authorization' })
  .use(roleController)       // → /authorization/roles
  .use(permissionController) // → /authorization/permissions