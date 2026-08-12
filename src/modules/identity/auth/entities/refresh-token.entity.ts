// src/modules/identity/auth/entities/refresh-token.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm'
import { UserEntity } from '../../user/entities/user.entity'

@Entity('refresh_tokens')
@Index(['token_hash'], { unique: true })
@Index(['user_id', 'revoked_at'])
export class RefreshTokenEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' , nullable: true})
  user_id: string | any

  @ManyToOne(() => 'UserEntity' as any, { nullable: true })
  @JoinColumn({ name: 'user_id' })
  user: any

  @Column({ type: 'text' , nullable: true})
  token_hash: string // Hash dari refresh token (bukan token asli!)

  @Column({ type: 'timestamp' })
  expires_at: Date

  @Column({ type: 'timestamp', nullable: true })
  revoked_at: Date | null

  @Column({ type: 'varchar', length: 45, nullable: true })
  ip_address: string

  @Column({ type: 'text', nullable: true })
  user_agent: string

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}