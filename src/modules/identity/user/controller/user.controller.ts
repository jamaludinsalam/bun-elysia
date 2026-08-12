// src/modules/identity/user/controller/user.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { UserService } from '../service/user.service'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export const userController = new Elysia({ prefix: '/users' })
  .decorate('userService', new UserService(dataSource))

  // GET /users
  .get('/', async ({ userService }) => {
    try {
      const users = await userService.findAll()
      
      return { data: users }
    } catch(e:any) {
      throw new BusinessError(e)
    }

  })

  // GET /users/:id
  .get('/:id', async ({ params, userService, set }) => {
    const user = await userService.findById(params.id)
    if (!user) {
      set.status = 404
      return { error: 'User not found' }
    }
    return { data: user }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /users
  .post('/', async ({ body, userService, set }) => {
    const existing = await userService.findByEmail(body.email)
    if (existing) {
      set.status = 409
      return { error: 'Email already registered' }
    }

    const user = await userService.create(body)
    set.status = 201
    return { data: user }
  }, {
    body: t.Object({
      email: t.String({ format: 'email' }),
      phone: t.Optional(t.String({ minLength: 10 })),
      password_hash: t.String({ minLength: 6 })
    })
  })

  // PUT /users/:id
  .put('/:id', async ({ params, body, userService, set }) => {
    const user = await userService.update(params.id, body)
    if (!user) {
      set.status = 404
      return { error: 'User not found' }
    }
    return { data: user }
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
  .put('/reactivate/:id', async ({ params, userService, set }) => {
    const userIsActive = await userService.findById(params.id)
    if (userIsActive) {
      set.status = StatusCode.Forbidden
      return { error: 'User masih aktif' }
    }
    const user = await userService.findByIdWithDeleted(params.id)
    if (!user) {
      set.status = 404
      return { error: 'User not found' }
    }
    const reactivate = await userService.reactivate(params.id)
    return { data: user }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    
  })

  // DELETE /users/:id
  .delete('/:id', async ({ params, userService, set }) => {
    const user = await userService.findById(params.id)
    if (!user) {
      set.status = 404
      return { error: 'User not found' }
    }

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