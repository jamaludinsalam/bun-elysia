// src/modules/authorization/role/controller/permission.controller.ts
import { Elysia, t } from 'elysia'
import { RoleService } from '../service/role.service'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { HOLDING_ADMIN_ROLES } from '../../../../infrastructure/plugins/auth'

export const permissionController = new Elysia({ prefix: '/permissions' })
  .decorate('roleService', new RoleService(dataSource))

  .get('/', async ({ roleService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const perms = await roleService.permRepo.find({ order: { resource: 'ASC', action: 'ASC' } })
    return { data: perms }
  })

  .post('/', async ({ body, roleService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const perm = await roleService.createPermission(body)
    set.status = 201
    return { data: perm }
  }, {
    body: t.Object({
      resource: t.String(),
      action: t.String(),
      scope: t.Optional(t.Union([t.Literal('own'), t.Literal('unit'), t.Literal('company'), t.Literal('holding')])),
      description: t.Optional(t.String())
    })
  })