// src/modules/bengkel/stock-part/entities/stock-movement.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm'

@Entity('stock_movements')
@Index(['part_id', 'created_at'])
export class StockMovementEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  company_id: string

  @Column({ type: 'uuid' })
  part_id: string

  @ManyToOne(() => 'PartEntity' as any, 'movements')
  @JoinColumn({ name: 'part_id' })
  part: any

  // 'IN' (stok masuk) | 'OUT' (stok keluar)
  @Column({ type: 'varchar', length: 10 })
  movement_type: string

  // Jumlah mutasi (selalu positif; arah ditentukan movement_type)
  @Column({ type: 'int' })
  qty: number

  // Snapshot stok sebelum & sesudah mutasi — untuk audit trail
  @Column({ type: 'int', default: 0 })
  before_qty: number

  @Column({ type: 'int', default: 0 })
  after_qty: number

  // Alasan mutasi: initial_stock | purchase_received | service_order_used | adjustment | return
  @Column({ type: 'varchar', length: 50, nullable: true })
  reason: string

  // Referensi dokumen asal (service_order_id / invoice_supplier_id / dll)
  @Column({ type: 'varchar', length: 50, nullable: true })
  reference_type: string

  @Column({ type: 'uuid', nullable: true })
  reference_id: string

  @Column({ type: 'text', nullable: true })
  notes: string

  @Column({ type: 'uuid', nullable: true })
  created_by: string

  @CreateDateColumn()
  created_at: Date
}