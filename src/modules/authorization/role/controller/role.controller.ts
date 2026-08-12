// src/modules/authorization/role/controller/role.controller.ts
import { Elysia, t } from 'elysia'
import { RoleService } from '../service/role.service'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'

export const roleController = new Elysia({ prefix: '/roles'})
  .decorate('roleService', new RoleService(dataSource))

  // GET /authorization/roles
  .get('/', async ({ query, roleService }) => {
    const roles = await roleService.findAll(query.company_id as string | undefined)
    return { data: roles }
  })

    // GET /authorization/roles/users/:userId/roles
  .get('/users/:userId/roles', async ({ params, roleService }) => {
    console.log('test sa')
    const roles = await roleService.getUserRoles(params.userId)
    return { data: roles }
  }, {
    params: t.Object({
      userId: t.String({ format: 'uuid' })
    })
  })

  // GET /authorization/roles/:id
  .get('/:id', async ({ params, roleService, set }) => {
    const role = await roleService.findById(params.id)
    if (!role) {
      set.status = 404
      return { error: 'Role not found' }
    }
    return { data: role }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /authorization/roles
  .post('/', async ({ body, roleService, set }) => {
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
  .post('/:id/permissions', async ({ params, body, roleService, set }) => {
    const role = await roleService.findById(params.id)
    if (!role) {
      set.status = 404
      return { error: 'Role not found' }
    }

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
  .post('/assign', async ({ body, roleService, set }) => {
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

