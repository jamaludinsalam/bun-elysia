// src/modules/identity/auth/controller/auth.controller.ts
import { Elysia, t } from 'elysia'
import { AuthService } from '../service/auth.service'
import getClientInfo from '../../../../infrastructure/plugins/get-client-info'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

const authService = new AuthService()

export const authController = new Elysia({ prefix: '/auth' })

  .post('/register', async ({ body, set }) => {
    const existing = await authService.findUserByEmail(body.email)
    if (existing) {
      set.status = 400
      return { error: 'Email already registered' }
    }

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
    })
  })

  .post('/login', async ({ body, set, request }) => {
    const {clientIp, userAgent} = getClientInfo(request)

    // console.log('set:', ctx)       // ← Debug
    const result = await authService.login(body.email, body.password, clientIp, userAgent)
    if (!result) {
      set.status = 401
      return { error: 'Invalid credentials' }
    }

    return { data: result }
  }, {
    body: t.Object({
      email: t.String({ format: 'email' }),
      password: t.String()
    })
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
    })
  })

  // POST /auth/refresh (update)
  .post('/refresh', async ({ body, set }) => {
    const tokens = await authService.refreshAccessToken(body.refreshToken)
    if (!tokens) {
      set.status = 401
      return { success: false, error: { message: 'Invalid or expired refresh token' } }
    }

    return { data: tokens }
  }, {
    body: t.Object({
      refreshToken: t.String()
    })
  })