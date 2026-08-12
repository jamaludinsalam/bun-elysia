// src/modules/organization/company/entities/holding.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, OneToMany } from 'typeorm'


@Entity('holdings')
export class HoldingEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'varchar', length: 100 })
  name: string

  @Column({ type: 'varchar', length: 20, unique: true })
  code: string

  @Column({ type: 'text', nullable: true })
  address: string

  @Column({ type: 'varchar', length: 50, nullable: true })
  phone: string

  @Column({ type: 'boolean', default: true })
  is_active: boolean

  @OneToMany(() => 'CompanyEntity' as any, 'holding')
  companies: any[]

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}