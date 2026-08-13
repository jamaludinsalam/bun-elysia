// src/modules/bengkel/stock-part/entities/part.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, OneToMany, CreateDateColumn, UpdateDateColumn } from 'typeorm'

@Entity('parts')
@Index(['company_id', 'part_no'], { unique: true })
export class PartEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  // Multi-tenant: semua part milik satu company (bengkel)
  @Column({ type: 'uuid' })
  company_id: string

  // Nomor part unik per company (kode sparepart dari supplier)
  @Column({ type: 'varchar', length: 50 })
  part_no: string

  @Column({ type: 'varchar', length: 200 })
  name: string

  @Column({ type: 'varchar', length: 50, nullable: true })
  category: string

  // Satuan: pcs | liter | set | meter | dll
  @Column({ type: 'varchar', length: 20, default: 'pcs' })
  unit: string

  // Stok saat ini — di-update otomatis lewat stock_movements
  @Column({ type: 'int', default: 0 })
  stock_qty: number

  // Batas minimum stok → trigger pembelian (reorder point)
  @Column({ type: 'int', default: 0 })
  min_stock: number

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  purchase_price: string | number

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  selling_price: string | number

  @Column({ type: 'varchar', length: 100, nullable: true })
  location: string

  @Column({ type: 'boolean', default: true })
  is_active: boolean

  @OneToMany(() => 'StockMovementEntity' as any, 'part')
  movements: any[]

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}