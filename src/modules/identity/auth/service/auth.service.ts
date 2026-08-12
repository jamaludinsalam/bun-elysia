// src/modules/identity/auth/service/auth.service.ts
import { Repository, DataSource, IsNull } from 'typeorm'
import { SignJWT, jwtVerify } from 'jose'
import { UserEntity } from '../../user/entities/user.entity'
import { CompanyUserRoleEntity } from '../../../authorization/role/entities/company-user-role.entity'
import { PasswordService } from './password.service'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { environment } from '../../../../config/environtment.constant'
import { RefreshTokenEntity } from '../entities/refresh-token.entity'
import { createHash } from 'crypto'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export interface JWTPayload {
  sub: string
  email: string
  company_id: string
  role: string
  scope: string
  type: 'access' | 'refresh'
}

export interface LoginResponse {
  accessToken: string
  refreshToken: string
  user: {
    id: string
    email: string
    company_id: string
    role: string
    scope: string
  }
}

export class AuthService {
  private userRepo: Repository<UserEntity>
  private curRepo: Repository<CompanyUserRoleEntity>
  private passwordService: PasswordService
  private refreshTokenRepo: Repository<RefreshTokenEntity>

  private accessSecret: Uint8Array
  private refreshSecret: Uint8Array

  constructor() {
    this.userRepo = dataSource.getRepository(UserEntity)
    this.curRepo = dataSource.getRepository(CompanyUserRoleEntity)
    this.refreshTokenRepo = dataSource.getRepository(RefreshTokenEntity)
    this.passwordService = new PasswordService()

    // Convert string secret ke Uint8Array untuk jose
    this.accessSecret = new TextEncoder().encode(environment.jwt.accessSecret!)
    this.refreshSecret = new TextEncoder().encode(environment.jwt.refreshSecret!)
  }

  // ─── Register ───
  async register(email: string, password: string, phone?: string): Promise<UserEntity> {
    const hashed = await this.passwordService.hash(password)
    const user = this.userRepo.create({
      email,
      password_hash: hashed,
      phone: phone 
    })
    return this.userRepo.save(user)
  }

  // ─── Login ───
  async login(email: string, password: string, ip?: string, userAgent?: string): Promise<LoginResponse | null> {
    const user = await this.userRepo.findOne({ where: { email } })
    if (!user) throw new BusinessError('Email belum terdaftar', StatusCode.Unauthorized)

    const valid = await this.passwordService.verify(password, user.password_hash)
    if (!valid) throw new BusinessError('Password Salah', StatusCode.Unauthorized)

    const primaryRole = await this.curRepo.findOne({
      where: { user_id: user.id, is_primary: true },
      relations: {
        role: true,
        company: true
      }
    })

    const companyId = primaryRole?.company_id || ''
    const roleName = primaryRole?.role?.name || 'unassigned'
    const scope = this.getScopeFromRoleLevel(primaryRole?.role?.level || 0)

    const payload = {
      sub: user.id,
      email: user.email,
      company_id: companyId,
      role: roleName,
      scope: scope
    }

    const accessToken = await this.signAccessToken(payload)
    const refreshToken = await this.signRefreshToken(user.id, ip, userAgent)

    await this.userRepo.update(user.id, { last_login_at: new Date() })

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        company_id: companyId,
        role: roleName,
        scope: scope
      }
    }
  }

  // ─── Sign Access Token (jose) ───
  public async signAccessToken(payload: Omit<JWTPayload, 'type'>): Promise<string> {
    return new SignJWT({ ...payload, type: 'access' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(environment.jwt.atExp)
      .setSubject(payload.sub)
      .sign(this.accessSecret)
  }

  // ─── Sign Refresh Token (jose) ───
  private async signRefreshToken(userId: string, ip?: string, userAgent?: string): Promise<string> {
    const refresh = await new SignJWT({ sub: userId, type: 'refresh' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(environment.jwt.rtExp)
      .setSubject(userId)
      .sign(this.refreshSecret)

    const refreshParse = JSON.parse(Buffer.from(refresh.split('.')[1], 'base64').toString());
    const expiresAt = new Date(refreshParse.exp * 1000)

    await this.refreshTokenRepo.save({
      //@ts-ignore
      user_id: userId,
      token_hash: refresh,
      expires_at: expiresAt,
      ip_address: ip || null,
      user_agent: userAgent || null
    })

    return refresh
  }

  // ─── Verify Access Token ───
  async verifyAccessToken(token: string): Promise<JWTPayload | null> {
    try {
      const { payload } = await jwtVerify(token, this.accessSecret, {
        clockTolerance: 60
      })
      return payload as unknown as JWTPayload
    } catch {
      return null
    }
  }

   // ─── Verify Access Token ───
  async verifyRefreshToken(token: string): Promise<JWTPayload | null> {
    try {
      const { payload } = await jwtVerify(token, this.refreshSecret, {
        clockTolerance: 60
      })
      return payload as unknown as JWTPayload
    } catch {
      return null
    }
  }

    // ─── Create Refresh Token 2───
  private async createRefreshToken(userId: string, ip?: string, userAgent?: string): Promise<string> {
    // Generate random token
    const tokenBytes = new Uint8Array(32)
    crypto.getRandomValues(tokenBytes)
    const token = Buffer.from(tokenBytes).toString('base64url')

    // Hash untuk disimpan di DB
    const tokenHash = createHash('sha256').update(token).digest('hex')

    const expiresAt = new Date()
    expiresAt.setDate(expiresAt.getDate() + 7) // 7 hari

    await this.refreshTokenRepo.save({
      //@ts-ignore
      user_id: userId,
      token_hash: tokenHash,
      expires_at: expiresAt,
      ip_address: ip || null,
      user_agent: userAgent || null
    })

    return token
  }

  // ─── Verify Refresh Token 2───
  async verifyRefreshToken2(token: string): Promise<{ sub: string } | null> {
    const tokenHash = createHash('sha256').update(token).digest('hex')
    // console.log('tokenHash',tokenHash)
    const stored = await this.refreshTokenRepo.findOne({
      where: {
        token_hash: tokenHash,
        revoked_at: IsNull()
      }
    })

    if (!stored) return null
    if (new Date() > stored.expires_at) return null

    return { sub: stored.user_id }
  }

  // ─── Refresh Access Token ───
  async refreshAccessToken(refreshToken: string): Promise<{ accessToken: string; refreshToken: string } | null> {
    const payload = await this.verifyRefreshToken(refreshToken)

    if (!payload) return null

    // Revoke old token (rotation)
    await this.revokeRefreshToken(refreshToken)

    // Create new refresh token
    const newRefreshToken = await this.signRefreshToken(payload.sub)

    // Create new access token
    const user = await this.userRepo.findOne({ where: { id: payload.sub } })
    if (!user) return null

    const primaryRole = await this.curRepo.findOne({
      where: { user_id: user.id, is_primary: true },
      relations: {
        role: true,
        company: true
      }
    })

    const accessToken = await this.signAccessToken({
      sub: user.id,
      email: user.email,
      company_id: primaryRole?.company_id || '',
      role: primaryRole?.role?.name || 'unassigned',
      scope: this.getScopeFromRoleLevel(primaryRole?.role?.level || 0)
    })

    return { accessToken, refreshToken: newRefreshToken }
  }

    // ─── Revoke Refresh Token ───
  async revokeRefreshToken(token: string): Promise<void> {
    // const tokenHash = createHash('sha256').update(token).digest('hex')
    await this.refreshTokenRepo.update(
      { token_hash: token },
      { revoked_at: new Date() }
    )
  }

  // ─── Revoke All User Sessions ───
  async revokeAllUserSessions(userId: string): Promise<void> {
    await this.refreshTokenRepo.update(
      { user_id: userId, revoked_at: IsNull() },
      { revoked_at: new Date() }
    )
  }

  // ─── Logout ───
  async logout(refreshToken: string): Promise<void> {
    return await this.revokeRefreshToken(refreshToken) 
  }


  // ─── Helper ───
  private getScopeFromRoleLevel(level: number): string {
    if (level >= 10) return 'holding'
    if (level >= 5) return 'company'
    if (level >= 4) return 'unit'
    return 'own'
  }

  // ─── Existing methods ───
  async findUserByEmail(email: string): Promise<UserEntity | null> {
    return this.userRepo.findOne({ where: { email } })
  }

  async createUser(data: Partial<UserEntity>): Promise<UserEntity> {
    const user = this.userRepo.create(data)
    return this.userRepo.save(user)
  }

  async hashPassword(password: string): Promise<string> {
    return this.passwordService.hash(password)
  }

  async verifyPassword(password: string, hash: string): Promise<boolean> {
    return this.passwordService.verify(password, hash)
  }
}