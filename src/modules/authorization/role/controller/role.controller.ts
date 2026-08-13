// src/modules/authorization/role/controller/role.controller.ts
import { Elysia, t } from 'elysia'
import { RoleService } from '../service/role.service'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { HOLDING_ADMIN_ROLES } from '../../../../infrastructure/plugins/auth'

export const roleController = new Elysia({ prefix: '/roles'})
  .decorate('roleService', new RoleService(dataSource))

  // GET /authorization/roles
  .get('/', async ({ query, roleService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const roles = await roleService.findAll(query.company_id as string | undefined)
    return { data: roles }
  })

    // GET /authorization/roles/users/:userId/roles
  .get('/users/:userId/roles', async ({ params, roleService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const roles = await roleService.getUserRoles(params.userId)
    return { data: roles }
  }, {
    params: t.Object({
      userId: t.String({ format: 'uuid' })
    })
  })

  // GET /authorization/users/:userId/access — ringkasan role + permission user (superadmin)
  .get('/users/:userId/access', async ({ params, roleService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const access = await roleService.getUserAccess(params.userId)
    return { data: access }
  }, {
    params: t.Object({
      userId: t.String({ format: 'uuid' })
    })
  })

  // GET /authorization/roles/:id
  .get('/:id', async ({ params, roleService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const role = await roleService.findById(params.id)
    if (!role) throw new BusinessError('Role not found', StatusCode.NotFound)
    return { data: role }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /authorization/roles
  .post('/', async ({ body, roleService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const role = await roleService.create(body)
    set.status = 201
    return { data: role }
  }, {
    body: t.Object({
      company_id: t.Optional(t.String({ format: 'uuid' })),
      name: t.String({ minLength: 1 }),
      display_name: t.String({ minLength: 1 }),
      level: t.Optional(t.Number({ minimum: 1, maximum: 10 }))
    })
  })

  // POST /authorization/roles/:id/permissions
  .post('/:id/permissions', async ({ params, body, roleService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const role = await roleService.findById(params.id)
    if (!role) throw new BusinessError('Role not found', StatusCode.NotFound)

    const rp = await roleService.assignPermission(params.id, body.permission_id, body.conditions)
    set.status = 201
    return { data: rp }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      permission_id: t.String({ format: 'uuid' }),
      conditions: t.Optional(t.Record(t.String(), t.Any()))
    })
  })

  // POST /authorization/assign
  .post('/assign', async ({ body, roleService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const assignment = await roleService.assignRoleToUser(body)
    set.status = 201
    return { data: assignment }
  }, {
    body: t.Object({
      company_id: t.Optional(t.Nullable(t.String({ format: 'uuid' }))),
      user_id: t.String({ format: 'uuid' }),
      role_id: t.String({ format: 'uuid' }),
      is_primary: t.Optional(t.Boolean())
    })
  })