// src/modules/purchasing/supplier/entities/supplier.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, OneToMany, CreateDateColumn, UpdateDateColumn } from 'typeorm'

@Entity('suppliers')
@Index(['company_id', 'code'], { unique: true })
export class SupplierEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  company_id: string

  // Kode unik per company (misal: SUP-001)
  @Column({ type: 'varchar', length: 50 })
  code: string

  @Column({ type: 'varchar', length: 200 })
  name: string

  @Column({ type: 'varchar', length: 150, nullable: true })
  contact_person: string

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string

  @Column({ type: 'varchar', length: 150, nullable: true })
  email: string

  @Column({ type: 'text', nullable: true })
  address: string

  @Column({ type: 'varchar', length: 50, nullable: true })
  npwp: string

  @Column({ type: 'boolean', default: true })
  is_active: boolean

  @OneToMany(() => 'SupplierPriceListEntity' as any, 'supplier')
  price_lists: any[]

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}