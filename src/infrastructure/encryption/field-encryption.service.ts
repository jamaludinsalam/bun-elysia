// src/infrastructure/encryption/field-encryption.service.ts
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'crypto'

const ALGORITHM = 'aes-256-gcm'
const KEY_LENGTH = 32
const IV_LENGTH = 16
const AUTH_TAG_LENGTH = 16

export interface EncryptedField {
  ciphertext: string      // base64
  authTag: string         // base64 (GCM authentication tag)
  iv: string              // base64
}

export class FieldEncryptionService {
  private readonly masterKey: Buffer

  constructor(masterKey: string) {
    // Derive 32-byte key dari master key menggunakan scrypt
    this.masterKey = scryptSync(masterKey, 'salt', KEY_LENGTH)
  }

  encrypt(plaintext: string): EncryptedField {
    const iv = randomBytes(IV_LENGTH)
    const cipher = createCipheriv(ALGORITHM, this.masterKey, iv)

    let ciphertext = cipher.update(plaintext, 'utf8', 'base64')
    ciphertext += cipher.final('base64')

    const authTag = cipher.getAuthTag()

    return {
      ciphertext,
      authTag: authTag.toString('base64'),
      iv: iv.toString('base64')
    }
  }

  decrypt(encrypted: EncryptedField): string {
    const decipher = createDecipheriv(
      ALGORITHM,
      this.masterKey,
      Buffer.from(encrypted.iv, 'base64')
    )

    decipher.setAuthTag(Buffer.from(encrypted.authTag, 'base64'))

    let plaintext = decipher.update(encrypted.ciphertext, 'base64', 'utf8')
    plaintext += decipher.final('utf8')

    return plaintext
  }

  /**
   * Serialize untuk disimpan di database (single JSON column)
   */
  serialize(encrypted: EncryptedField): string {
    return JSON.stringify(encrypted)
  }

  /**
   * Deserialize dari database
   */
  deserialize(stored: string): EncryptedField {
    return JSON.parse(stored)
  }
}