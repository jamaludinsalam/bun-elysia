// src/modules/bengkel/customer/entities/customer.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, OneToMany, CreateDateColumn, UpdateDateColumn } from 'typeorm'
import { VehicleEntity } from '../../vehicle/entities/vehicle.entity'

@Entity('customers')
@Index(['company_id'])
export class CustomerEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  // Multi-tenant: semua data customer milik satu company (bengkel)
  @Column({ type: 'uuid' })
  company_id: string

  // 'individual' | 'corporate' — SATU tabel, bukan dua tabel terpisah
  @Column({ type: 'varchar', length: 20, default: 'individual' })
  customer_type: string

  @Column({ type: 'varchar', length: 150 })
  name: string

  @Column({ type: 'varchar', length: 30, nullable: true })
  phone: string

  @Column({ type: 'varchar', length: 150, nullable: true })
  email: string

  @Column({ type: 'text', nullable: true })
  address: string

  // ─── Khusus corporate ───
  @Column({ type: 'varchar', length: 50, nullable: true })
  npwp: string

  @Column({ type: 'varchar', length: 150, nullable: true })
  pic_name: string

  @Column({ type: 'varchar', length: 30, nullable: true })
  pic_phone: string

  @Column({ type: 'boolean', default: true })
  is_active: boolean

  @OneToMany(() => 'VehicleEntity' as any, 'customer')
  vehicles: any[]

  @OneToMany(() => 'ServiceOrderEntity' as any, 'customer')
  service_orders: any[]

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}
