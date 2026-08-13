// src/modules/purchasing/goods-receipt/entities/goods-receipt-item.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm'

@Entity('goods_receipt_items')
@Index(['goods_receipt_id'])
export class GoodsReceiptItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  goods_receipt_id: string

  @ManyToOne(() => 'GoodsReceiptEntity' as any, 'items')
  @JoinColumn({ name: 'goods_receipt_id' })
  goods_receipt: any

  @Column({ type: 'uuid', nullable: true })
  part_id: string | null

  @Column({ type: 'varchar', length: 50 })
  part_no: string

  @Column({ type: 'varchar', length: 200 })
  part_name: string

  @Column({ type: 'varchar', length: 20, default: 'pcs' })
  unit: string

  @Column({ type: 'int', default: 1 })
  qty_received: number

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  unit_price: string | number

  @CreateDateColumn()
  created_at: Date
}