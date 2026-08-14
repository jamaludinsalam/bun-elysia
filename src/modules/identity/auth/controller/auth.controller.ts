// src/modules/identity/auth/controller/auth.controller.ts
import { Elysia, t } from 'elysia'
import { AuthService } from '../service/auth.service'
import { RoleService } from '../../../authorization/role/service/role.service'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import getClientInfo from '../../../../infrastructure/plugins/get-client-info'
import { guardAuth } from '../../../../infrastructure/plugins/auth.guard'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

const authService = new AuthService()
const roleService = new RoleService(dataSource)

export const authController = new Elysia()

  // GET /identity/auth/me — role & permission user yang sedang login
  .get('/me', async ({ ...ctx }) => {
    const user = await guardAuth(ctx)

    const access = await roleService.getUserAccess(user.id)
    return {
      data: {
        id: user.id,
        email: user.email,
        company_id: user.company_id || null,
        role: user.role,
        scope: user.scope,
        employee: access.employee,
        roles: access.roles,
        permissions: access.permissions
      }
    }
  })

  .post('/register', async ({ body, set }) => {
    const existing = await authService.findUserByEmail(body.email)
    if (existing) throw new BusinessError('Email already registered', StatusCode.BadRequest)

    const user = await authService.register(body.email, body.password, body.phone)

    const accessToken = await authService.signAccessToken({
      sub: user.id,
      email: user.email,
      company_id: '',
      role: 'unassigned',
      scope: 'none'
    })

    set.status = 201
    return {
      data: {
        accessToken,
        user: {
          id: user.id,
          email: user.email,
          status: 'unassigned'
        }
      }
    }
  }, {
    body: t.Object({
      email: t.String({ format: 'email' }),
      password: t.String({ minLength: 8 }),
      phone: t.Optional(t.String({ minLength: 10 }))
    }),
    detail: { security: [] }
  })

  .post('/login', async ({ body, set, request }) => {
    const {clientIp, userAgent} = getClientInfo(request)

    // console.log('set:', ctx)       // ← Debug
    const result = await authService.login(body.email, body.password, clientIp, userAgent)
    if (!result) throw new BusinessError('Invalid credentials', StatusCode.Unauthorized)

    return { data: result }
  }, {
    body: t.Object({
      email: t.String({ format: 'email' }),
      password: t.String()
    }),
    detail: { security: [] }
  })

  // POST /auth/logout
  .post('/logout', async ({ body, set }) => {
   
    if(!body.refreshToken) throw new BusinessError('Token tidak ada', StatusCode.Unauthorized)
    await authService.logout(body.refreshToken)

    set.status = 200
    return { success: true, message: 'Logged out successfully' }
  }, {
    body: t.Object({
      refreshToken: t.String()
    }),
    detail: { security: [] }
  })

  // POST /auth/refresh (update)
  .post('/refresh', async ({ body, set }) => {
    const tokens = await authService.refreshAccessToken(body.refreshToken)
    if (!tokens) throw new BusinessError('Invalid or expired refresh token', StatusCode.Unauthorized)

    return { data: tokens }
  }, {
    body: t.Object({
      refreshToken: t.String()
    }),
    detail: { security: [] }
  })