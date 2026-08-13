// src/modules/bengkel/service-order/entities/service-order-item.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm'

@Entity('service_order_items')
@Index(['company_id'])
export class ServiceOrderItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  company_id: string

  @Column({ type: 'uuid' })
  service_order_id: string

  @ManyToOne(() => 'ServiceOrderEntity' as any, 'items')
  @JoinColumn({ name: 'service_order_id' })
  service_order: any

  // 'service' (jasa) | 'part' (sparepart)
  @Column({ type: 'varchar', length: 20, default: 'service' })
  item_type: string

  @Column({ type: 'varchar', length: 200 })
  description: string

  // Opsional: referensi part stok (untuk integrasi stock_movements OUT)
  @Column({ type: 'uuid', nullable: true })
  part_id: string | null

  @Column({ type: 'int', default: 1 })
  qty: number

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  unit_price: string | number

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  subtotal: string | number

  // Referensi standard minutes (job_standards) — dipakai untuk performa mekanik
  @Column({ type: 'int', nullable: true })
  standard_minutes: number

  @Column({ type: 'text', nullable: true })
  notes: string

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}