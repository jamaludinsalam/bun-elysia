// src/modules/bengkel/service-order/entities/service-order.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, ManyToOne, JoinColumn, OneToMany, CreateDateColumn, UpdateDateColumn } from 'typeorm'

@Entity('service_orders')
@Index(['company_id'])
@Index(['company_id', 'order_no'], { unique: true })
export class ServiceOrderEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  company_id: string

  // No. order auto-generate, unik per company. Contoh: SO-20260813-0001
  @Column({ type: 'varchar', length: 30 })
  order_no: string

  @Column({ type: 'uuid' })
  vehicle_id: string

  @ManyToOne(() => 'VehicleEntity' as any, 'service_orders')
  @JoinColumn({ name: 'vehicle_id' })
  vehicle: any

  @Column({ type: 'uuid' })
  customer_id: string

  @ManyToOne(() => 'CustomerEntity' as any, 'service_orders')
  @JoinColumn({ name: 'customer_id' })
  customer: any

  // Service Advisor yang menerima kendaraan
  @Column({ type: 'uuid', nullable: true })
  sa_employee_id: string

  @ManyToOne(() => 'EmployeeEntity' as any, 'sa_orders')
  @JoinColumn({ name: 'sa_employee_id' })
  sa_employee: any

  // Mekanik yang mengerjakan
  @Column({ type: 'uuid', nullable: true })
  mechanic_id: string

  @ManyToOne(() => 'EmployeeEntity' as any, 'mechanic_orders')
  @JoinColumn({ name: 'mechanic_id' })
  mechanic: any

  @Column({ type: 'text', nullable: true })
  complaint: string

  // ─── Status (model GANDA: operasional vs pembayaran) ───
  // DRAFT → CHECKLIST → ESTIMATED → APPROVED → IN_PROGRESS → DONE → CLOSED | CANCELLED
  @Column({ type: 'varchar', length: 20, default: 'DRAFT' })
  order_status: string

  // UNPAID → PARTIAL → PAID → PENDING_RECONCILIATION → RECONCILED
  @Column({ type: 'varchar', length: 30, default: 'UNPAID' })
  payment_status: string

  // ─── Pembayaran (Fase 3: Payment Flow) ───
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  paid_amount: string | number

  // CASH | EDC | QRIS | TRANSFER
  @Column({ type: 'varchar', length: 20, nullable: true })
  payment_method: string

  // No referensi transaksi (no EDC/QRIS/transfer)
  @Column({ type: 'varchar', length: 60, nullable: true })
  payment_reference: string

  @Column({ type: 'timestamp', nullable: true })
  payment_received_at: Date

  @Column({ type: 'timestamp', nullable: true })
  handover_at: Date

  @Column({ type: 'uuid', nullable: true })
  reconciled_by: string

  @Column({ type: 'timestamp', nullable: true })
  reconciled_at: Date

  // ─── Estimasi & Biaya ───
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  estimated_total: string | number

  @Column({ type: 'int', default: 0 })
  total_standard_minutes: number

  // ─── Approval (internal SA) ───
  @Column({ type: 'boolean', default: false })
  is_self_approved: boolean

  @Column({ type: 'uuid', nullable: true })
  approved_by: string

  @Column({ type: 'timestamp', nullable: true })
  approved_at: Date

  @Column({ type: 'timestamp', nullable: true })
  customer_approved_at: Date

  // Alasan tolak (SA revisi estimasi) / batal (customer tidak setuju)
  @Column({ type: 'text', nullable: true })
  reject_reason: string

  @Column({ type: 'text', nullable: true })
  cancel_reason: string

  @Column({ type: 'text', nullable: true })
  notes: string

  // ─── Clock in/out (Fase 3: performa mekanik) ───
  @Column({ type: 'timestamp', nullable: true })
  clock_in_at: Date

  @Column({ type: 'timestamp', nullable: true })
  clock_out_at: Date

  @Column({ type: 'int', nullable: true })
  actual_minutes: number

  // Rasio standard vs aktual (1 = tepat waktu, >1 lebih cepat, <1 lebih lambat)
  @Column({ type: 'double precision', nullable: true })
  efficiency: number

  @Column({ type: 'timestamp', nullable: true })
  completed_at: Date

  @Column({ type: 'timestamp', nullable: true })
  closed_at: Date

  @OneToMany(() => 'ServiceOrderItemEntity' as any, 'service_order')
  items: any[]

  @OneToMany(() => 'ChecklistItemEntity' as any, 'service_order')
  checklist_items: any[]

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}