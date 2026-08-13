// src/modules/purchasing/supplier/entities/supplier-price-list.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, ManyToOne, JoinColumn, OneToMany, CreateDateColumn, UpdateDateColumn } from 'typeorm'

@Entity('supplier_price_lists')
@Index(['supplier_id'])
@Index(['company_id'])
export class SupplierPriceListEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  company_id: string

  @Column({ type: 'uuid' })
  supplier_id: string

  @ManyToOne(() => 'SupplierEntity' as any, 'price_lists')
  @JoinColumn({ name: 'supplier_id' })
  supplier: any

  // Opsional: link ke master part (untuk reorder / pembanding harga)
  @Column({ type: 'uuid', nullable: true })
  part_id: string

  @Column({ type: 'varchar', length: 50, nullable: true })
  part_no: string

  @Column({ type: 'varchar', length: 200 })
  part_name: string

  @Column({ type: 'varchar', length: 20, default: 'pcs' })
  unit: string

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  unit_price: string | number

  @Column({ type: 'date', nullable: true })
  valid_from: string

  @Column({ type: 'date', nullable: true })
  valid_to: string

  @Column({ type: 'boolean', default: true })
  is_active: boolean

  @OneToMany(() => 'SupplierPriceHistoryEntity' as any, 'price_list')
  price_history: any[]

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}