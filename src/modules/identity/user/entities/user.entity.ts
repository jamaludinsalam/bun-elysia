// src/modules/identity/user/entities/user.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index, DeleteDateColumn } from 'typeorm'

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 100 })
  email: string

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 20, nullable: true })
  phone: string

  @Column({ type: 'varchar', length: 255 })
  password_hash: string

  @Column({ type: 'boolean', default: false })
  email_verified: boolean

  @Column({ type: 'boolean', default: false })
  phone_verified: boolean

  @Column({ type: 'boolean', default: true })
  is_active: boolean

  @Column({ type: 'timestamp', nullable: true })
  last_login_at: Date

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date

  @DeleteDateColumn({ nullable: true })
  deleted_at: Date
}