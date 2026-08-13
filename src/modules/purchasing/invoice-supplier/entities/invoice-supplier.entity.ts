// src/modules/purchasing/invoice-supplier/entities/invoice-supplier.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn, Index } from 'typeorm'

@Entity('invoices_supplier')
@Index(['company_id'])
export class InvoiceSupplierEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  company_id: string

  @Column({ type: 'varchar', length: 100 })
  supplier_name: string

  @Column({ type: 'varchar', length: 50 })
  invoice_no: string

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  amount: string | number

  // DRAFT → APPROVED → PAID → COMPLETED
  @Column({ type: 'varchar', length: 30, default: 'DRAFT' })
  status: string

  @Column({ type: 'text', nullable: true })
  notes: string

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}