// src/modules/purchasing/purchase-request/entities/purchase-request-item.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm'

@Entity('purchase_request_items')
@Index(['purchase_request_id'])
export class PurchaseRequestItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  purchase_request_id: string | null

  @ManyToOne(() => 'PurchaseRequestEntity' as any, 'items')
  @JoinColumn({ name: 'purchase_request_id' })
  purchase_request: any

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

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  unit_price_estimate: string | number

  @Column({ type: 'text', nullable: true })
  notes: string | null

  @CreateDateColumn()
  created_at: Date
}