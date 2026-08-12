// src/modules/identity/auth/service/password.service.ts

export class PasswordService {
  /**
   * Hash password dengan Argon2id (recommended)
   * memoryCost: 64MB, timeCost: 3 iterations, parallelism: 4
   */
  async hash(password: string): Promise<string> {
    return await Bun.password.hash(password, {
      algorithm: 'argon2id',
      memoryCost: 65536,    // 64 MB
      timeCost: 3,          // 3 iterations
      //@ts-ignore
      parallelism: 4        // 4 parallel threads
    })
  }

  /**
   * Verify password
   */
  async verify(password: string, hash: string): Promise<boolean> {
    const verf =  await Bun.password.verify(password, hash)
    return verf
  }

  /**
   * Legacy: bcrypt (kalau butuh compatibility dengan sistem lama)
   */
  async hashBcrypt(password: string): Promise<string> {
    return await Bun.password.hash(password, {
      algorithm: 'bcrypt',
      cost: 12
    })
  }
}