// src/modules/organization/company/entities/unit.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm'



@Entity('units')
export class UnitEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'varchar', length: 100 })
  name: string

  @Column({ type: 'varchar', length: 50, nullable: true })
  code: string

  @Column({ type: 'text', nullable: true })
  address: string

  @Column({ type: 'boolean', default: true })
  is_active: boolean

  @Column({ type: 'uuid' })
  company_id: string

  @ManyToOne(() => 'CompanyEntity' as any, 'units')
  @JoinColumn({ name: 'company_id' })
  company: any

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}