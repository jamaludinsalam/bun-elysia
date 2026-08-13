// src/modules/purchasing/goods-receipt/entities/goods-receipt.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, OneToMany, CreateDateColumn, UpdateDateColumn } from 'typeorm'

@Entity('goods_receipts')
@Index(['company_id'])
@Index(['company_id', 'grn_no'], { unique: true })
export class GoodsReceiptEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  company_id: string

  // No GRN auto-generate, unik per company. Contoh: GRN-20260814-0001
  @Column({ type: 'varchar', length: 50 })
  grn_no: string

  @Column({ type: 'uuid' })
  purchase_order_id: string

  @Column({ type: 'uuid' })
  supplier_id: string | null

  @Column({ type: 'uuid' })
  received_by: string

  // RECEIVED | CANCELLED
  @Column({ type: 'varchar', length: 30, default: 'RECEIVED' })
  status: string

  @Column({ type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  received_at: Date

  @Column({ type: 'text', nullable: true })
  notes: string | null

  @OneToMany(() => 'GoodsReceiptItemEntity' as any, 'goods_receipt')
  items: any[]

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}