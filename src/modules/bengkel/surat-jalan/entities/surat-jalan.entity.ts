// src/modules/bengkel/surat-jalan/entities/surat-jalan.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm'

@Entity('surat_jalan')
@Index(['company_id', 'sj_no'], { unique: true })
@Index(['service_order_id'])
export class SuratJalanEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  company_id: string

  // No surat jalan auto-generate, unik per company. Contoh: SJ-20260813-0001
  @Column({ type: 'varchar', length: 30 })
  sj_no: string

  @Column({ type: 'uuid' })
  service_order_id: string

  @ManyToOne(() => 'ServiceOrderEntity' as any)
  @JoinColumn({ name: 'service_order_id' })
  service_order: any

  @Column({ type: 'uuid' })
  customer_id: string

  @ManyToOne(() => 'CustomerEntity' as any)
  @JoinColumn({ name: 'customer_id' })
  customer: any

  @Column({ type: 'uuid' })
  vehicle_id: string

  @ManyToOne(() => 'VehicleEntity' as any)
  @JoinColumn({ name: 'vehicle_id' })
  vehicle: any

  // Snapshot daftar item yang diserahkan: [{ description, qty, unit }]
  @Column({ type: 'jsonb', default: [] })
  items: { description: string; qty: number; unit: string }[]

  // DRAFT → RELEASED → CANCELLED
  @Column({ type: 'varchar', length: 20, default: 'DRAFT' })
  status: string

  @Column({ type: 'timestamp', nullable: true })
  released_at: Date

  @Column({ type: 'text', nullable: true })
  notes: string

  @Column({ type: 'uuid', nullable: true })
  created_by: string

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}