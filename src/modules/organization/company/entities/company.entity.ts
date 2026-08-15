// src/modules/organization/company/entities/company.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToMany, CreateDateColumn, UpdateDateColumn } from 'typeorm'

import { UnitEntity } from '../../unit/entities/unit.entity'

@Entity('companies')
export class CompanyEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'varchar', length: 100 })
  name: string

  @Column({ type: 'varchar', length: 20, unique: true })
  code: string

  @Column({ type: 'varchar', length: 50, default: 'bengkel' })
  type: string // bengkel, tambang, dll (untuk extend)

  @Column({ type: 'text', nullable: true })
  address: string

  @Column({ type: 'boolean', default: true })
  is_active: boolean

  /** Object key logo company di MinIO (null = belum ada logo). */
  @Column({ type: 'varchar', length: 255, nullable: true })
  logo_url: string | null

  @Column({ type: 'uuid' })
  holding_id: string

  // @ManyToOne(() => 'HoldingEntity', (holding) => holding.companies)
  @ManyToOne(() => 'HoldingEntity' as any, 'companies')
  @JoinColumn({ name: 'holding_id' })
  holding: any

  @OneToMany(() => UnitEntity, (unit) => unit.company)
  units: UnitEntity[]

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}