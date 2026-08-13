// src/modules/purchasing/supplier/entities/supplier-price-history.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm'

@Entity('supplier_price_history')
@Index(['price_list_id'])
@Index(['company_id'])
export class SupplierPriceHistoryEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  company_id: string

  @Column({ type: 'uuid' })
  supplier_id: string

  @Column({ type: 'uuid', nullable: true })
  price_list_id: string

  @ManyToOne(() => 'SupplierPriceListEntity' as any, 'price_history')
  @JoinColumn({ name: 'price_list_id' })
  price_list: any

  @Column({ type: 'uuid', nullable: true })
  part_id: string

  @Column({ type: 'varchar', length: 50, nullable: true })
  part_no: string

  @Column({ type: 'varchar', length: 200 })
  part_name: string

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  old_price: string | number

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  new_price: string | number

  @Column({ type: 'uuid', nullable: true })
  changed_by: string

  @CreateDateColumn()
  created_at: Date
}