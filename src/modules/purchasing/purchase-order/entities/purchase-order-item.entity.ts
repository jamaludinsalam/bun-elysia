// src/modules/purchasing/purchase-order/entities/purchase-order-item.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm'

@Entity('purchase_order_items')
@Index(['purchase_order_id'])
export class PurchaseOrderItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  purchase_order_id: string

  @ManyToOne(() => 'PurchaseOrderEntity' as any, 'items')
  @JoinColumn({ name: 'purchase_order_id' })
  purchase_order: any

  @Column({ type: 'uuid', nullable: true })
  part_id: string | null

  @Column({ type: 'varchar', length: 50 })
  part_no: string

  @Column({ type: 'varchar', length: 200 })
  part_name: string

  @Column({ type: 'varchar', length: 20, default: 'pcs' })
  unit: string

  @Column({ type: 'int', default: 1 })
  qty: number

  @Column({ type: 'int', default: 0 })
  qty_received: number

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  unit_price: string | number

  @Column({ type: 'text', nullable: true })
  notes: string | null

  @CreateDateColumn()
  created_at: Date
}