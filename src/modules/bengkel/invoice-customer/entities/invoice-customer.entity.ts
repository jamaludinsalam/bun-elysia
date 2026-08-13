// src/modules/bengkel/invoice-customer/entities/invoice-customer.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm'

@Entity('invoices_customer')
@Index(['company_id', 'invoice_no'], { unique: true })
@Index(['service_order_id'])
export class InvoiceCustomerEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  company_id: string

  // No invoice auto-generate, unik per company. Contoh: INV-20260813-0001
  @Column({ type: 'varchar', length: 30 })
  invoice_no: string

  @Column({ type: 'uuid' })
  service_order_id: string

  @ManyToOne(() => 'ServiceOrderEntity' as any)
  @JoinColumn({ name: 'service_order_id' })
  service_order: any

  @Column({ type: 'uuid' })
  customer_id: string

  @ManyToOne(() => 'CustomerEntity' as any)
  @JoinColumn({ name: 'customer_id' })
  customer: any

  @Column({ type: 'uuid' })
  vehicle_id: string

  @ManyToOne(() => 'VehicleEntity' as any)
  @JoinColumn({ name: 'vehicle_id' })
  vehicle: any

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  subtotal: string | number

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  discount: string | number

  @Column({ type: 'numeric', precision: 5, scale: 2, default: 0 })
  tax_percent: string | number

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  tax_amount: string | number

  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  total: string | number

  // Sinkron dari service_order.payment_status (UNPAID/PARTIAL/PAID/RECONCILED)
  @Column({ type: 'varchar', length: 30, default: 'UNPAID' })
  payment_status: string

  // DRAFT → ISSUED → CANCELLED
  @Column({ type: 'varchar', length: 20, default: 'DRAFT' })
  status: string

  @Column({ type: 'timestamp', nullable: true })
  issued_at: Date

  @Column({ type: 'timestamp', nullable: true })
  cancelled_at: Date

  @Column({ type: 'text', nullable: true })
  notes: string

  @Column({ type: 'uuid', nullable: true })
  created_by: string

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}