// src/infrastructure/plugins/auth.guard.ts
import { Context } from 'elysia'
import { jwtVerify } from 'jose'
import { AuthContext } from './auth.plugin'
import { BusinessError, StatusCode } from './business-error'
import { environment } from '../../config/environtment.constant'

const accessSecret = new TextEncoder().encode(environment.jwt.accessSecret!)

export async function guardAuth(ctx: Pick<Context, 'request'>): Promise<AuthContext['user']> {
  const authHeader = ctx.request.headers.get('authorization')
  if (!authHeader) throw new BusinessError('Unauthorized: token not found', StatusCode.Unauthorized)
    
  const token = authHeader.replace('Bearer ', '')

  try{
    const { payload } = await jwtVerify(token, accessSecret, { clockTolerance: 60 })

    if (payload.type !== 'access') throw new Error('Invalid token type')

    return {
        id: payload.sub as string,
        email: payload.email as string,
        company_id: payload.company_id as string,
        role: payload.role as string,
        scope: payload.scope as string
    }
  } catch(e:any) {
    throw new BusinessError(e, StatusCode.Unauthorized)
  }

}

export function guardRole(user: AuthContext['user'], allowedRoles: string[]): void {
  if (!user) throw new Error('Unauthorized')
  if (!allowedRoles.includes(user.role)) {
    throw new BusinessError(`Forbidden. Required: ${allowedRoles.join(' or ')}`, StatusCode.Forbidden)
  }
}

export function guardScope(user: AuthContext['user'], minScope: string): void {
  const levels = { own: 1, unit: 2, company: 3, holding: 4 }
  if (!user) throw new BusinessError('Unauthorized', StatusCode.Unauthorized)
  if ((levels[user.scope as keyof typeof levels] || 0) < levels[minScope as keyof typeof levels]) {
    throw new BusinessError(`Forbidden. Required scope: ${minScope}`, StatusCode.Forbidden)
  }
}