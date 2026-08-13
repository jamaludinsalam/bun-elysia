// src/modules/identity/user/controller/user.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { UserService } from '../service/user.service'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { HOLDING_ADMIN_ROLES } from '../../../../infrastructure/plugins/auth'

export const userController = new Elysia()
  .decorate('userService', new UserService(dataSource))

  // GET /users
  .get('/', async ({ userService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    try {
      const users = await userService.findAll()
      
      return { data: users }
    } catch(e:any) {
      if (e instanceof BusinessError) throw e
      throw new BusinessError(e?.message ?? 'Terjadi kesalahan internal pada server.', StatusCode.InternalServerError)
    }

  })

  // GET /users/:id
  .get('/:id', async ({ params, userService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const userData = await userService.findById(params.id)
    if (!userData) throw new BusinessError('User not found', StatusCode.NotFound)
    return { data: userData }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /users
  .post('/', async ({ body, userService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const existing = await userService.findByEmail(body.email)
    if (existing) throw new BusinessError('Email already registered', StatusCode.Conflict)

    const created = await userService.create(body)
    set.status = 201
    return { data: created }
  }, {
    body: t.Object({
      email: t.String({ format: 'email' }),
      phone: t.Optional(t.String({ minLength: 10 })),
      password_hash: t.String({ minLength: 6 })
    })
  })

  // PUT /users/:id
  .put('/:id', async ({ params, body, userService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const updated = await userService.update(params.id, body)
    if (!updated) throw new BusinessError('User not found', StatusCode.NotFound)
    return { data: updated }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      email: t.Optional(t.String({ format: 'email' })),
      phone: t.Optional(t.String()),
      is_active: t.Optional(t.Boolean())
    })
  })

  // PUT /users/reactivate/:id
  .put('/reactivate/:id', async ({ params, userService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const userIsActive = await userService.findById(params.id)
    if (userIsActive) throw new BusinessError('User masih aktif', StatusCode.Forbidden)
    const userData = await userService.findByIdWithDeleted(params.id)
    if (!userData) throw new BusinessError('User not found', StatusCode.NotFound)
    const reactivate = await userService.reactivate(params.id)
    return { data: userData }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    
  })

  // DELETE /users/:id
  .delete('/:id', async ({ params, userService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const userData = await userService.findById(params.id)
    if (!userData) throw new BusinessError('User not found', StatusCode.NotFound)

    await userService.remove(params.id)
    set.status = 204
    return {
      status: "Sukses menghapus"
    }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })