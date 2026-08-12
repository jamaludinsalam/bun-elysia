// src/infrastructure/plugins/auth.plugin.ts
import { Elysia } from 'elysia'
import { jwtVerify } from 'jose'
import dataSource from '../database/typeorm/postgres'
import { CompanyUserRoleEntity } from '../../modules/authorization/role/entities/company-user-role.entity'
import { BusinessError, StatusCode } from './business-error'
import { environment } from '../../config/environtment.constant'

const accessSecret = new TextEncoder().encode(environment.jwt.accessSecret!)

export interface AuthContext {
  user: {
    id: string
    email: string
    company_id: string
    role: string
    scope: string
  } | null | any
}

export const authPlugin = new Elysia({ name: 'Plugin.Auth' })
  .derive(async ({ request, set }): Promise<AuthContext|any> => {
    // Default: user belum login
    const ctx: AuthContext = { user: null }

    const authHeader = request.headers.get('authorization')
    if (!authHeader) return ctx

    const token = authHeader.replace('Bearer ', '')
    if (!token) return ctx

    try {
      const { payload } = await jwtVerify(token, accessSecret, {
        clockTolerance: 60
      })

      // Token expired atau bukan access token
      if (payload.type !== 'access') return ctx

      ctx.user = {
        id: payload.sub as string,
        email: payload.email as string,
        company_id: payload.company_id as string,
        role: payload.role as string,
        scope: payload.scope as string
      }
    } catch {
      // Token invalid, biarkan user = null
      ctx.user = null
    }

    return ctx
  })
  .macro({
    // Macro: requireAuth — harus login
    requireAuth(enabled: boolean) {
      if (!enabled) return
      return {
        beforeHandle({ user, set }) {
          if (!user) {
            set.status = 401
            throw new BusinessError('Unauthorized. Please login.' , StatusCode.Unauthorized)
          }
        }
      }
    },

    // Macro: requireRole — harus punya role tertentu
    requireRole(roles: string[]) {
      return {
        beforeHandle({ user, set }) {
          if (!user) {
            set.status = 401
            throw new BusinessError('Unauthorized.' , StatusCode.Unauthorized)
          }

          if (!roles.includes(user.role)) {
            set.status = 403
            throw new BusinessError(`Forbidden. Required role: ${roles.join(' or ')} , Current Role: ${user.role}` , StatusCode.Forbidden)
       
          }
        }
      }
    },

    // Macro: requireScope — harus punya scope minimal
    requireScope(minScope: 'own' | 'unit' | 'company' | 'holding') {
      const scopeLevel = { own: 1, unit: 2, company: 3, holding: 4 }
      return {
        beforeHandle({ user, set }) {
          if (!user) {
            set.status = 401
            throw new BusinessError('Unauthorized.' , StatusCode.Unauthorized)
          }

          const userLevel = scopeLevel[user.scope as keyof typeof scopeLevel] || 0
          const requiredLevel = scopeLevel[minScope]

          if (userLevel < requiredLevel) {
            set.status = 403
            throw new BusinessError(`Forbidden. Required scope: ${minScope} , Current Scope: ${user.scope}` , StatusCode.Forbidden)
          }
        }
      }
    },

    // Macro: requirePermission — cek permission spesifik
    requirePermission(resource: string, action: string) {
      return {
        beforeHandle({ user, set }) {
          if (!user) {
            set.status = 401
            throw new BusinessError('Unauthorized.' , StatusCode.Unauthorized)
          }

          // TODO: Implementasi cek permission ke database
          // Untuk sekarang, superadmin bypass
          if (user.role === 'superadmin') return

          // Placeholder: nanti query ke role_permissions
          set.status = 403
          throw new BusinessError(`Forbidden. Permission required: ${resource}:${action} ` , StatusCode.Forbidden)
          return {
            success: false,
            error: {
              message: `Forbidden. Permission required: ${resource}:${action}`
            }
          }
        }
      }
    }
  })