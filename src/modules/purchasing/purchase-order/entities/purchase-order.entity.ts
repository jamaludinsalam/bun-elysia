// src/modules/purchasing/purchase-order/entities/purchase-order.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, OneToMany, CreateDateColumn, UpdateDateColumn } from 'typeorm'

@Entity('purchase_orders')
@Index(['company_id'])
@Index(['company_id', 'po_no'], { unique: true })
export class PurchaseOrderEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  company_id: string

  // No PO auto-generate, unik per company. Contoh: PO-20260814-0001
  @Column({ type: 'varchar', length: 50 })
  po_no: string

  @Column({ type: 'uuid', nullable: true })
  purchase_request_id: string | null

  @Column({ type: 'uuid' })
  supplier_id: string | null

  @Column({ type: 'uuid' })
  created_by: string

  // DRAFT → SENT → PARTIALLY_RECEIVED → RECEIVED | CANCELLED
  @Column({ type: 'varchar', length: 30, default: 'DRAFT' })
  status: string

  @Column({ type: 'date', nullable: true })
  order_date: string | null

  @Column({ type: 'date', nullable: true })
  expected_date: string | null

  @Column({ type: 'text', nullable: true })
  notes: string | null

  @OneToMany(() => 'PurchaseOrderItemEntity' as any, 'purchase_order')
  items: any[]

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}