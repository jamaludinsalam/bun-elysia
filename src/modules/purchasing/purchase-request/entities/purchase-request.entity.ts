// src/modules/purchasing/purchase-request/entities/purchase-request.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, OneToMany, CreateDateColumn, UpdateDateColumn } from 'typeorm'

@Entity('purchase_requests')
@Index(['company_id'])
@Index(['company_id', 'pr_no'], { unique: true })
export class PurchaseRequestEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  company_id: string

  // No PR auto-generate, unik per company. Contoh: PR-20260814-0001
  @Column({ type: 'varchar', length: 50 })
  pr_no: string

  @Column({ type: 'uuid', nullable: true })
  supplier_id: string | null

  @Column({ type: 'uuid' })
  requested_by: string

  // DRAFT → SUBMITTED → APPROVED → CONVERTED | REJECTED | CANCELLED
  @Column({ type: 'varchar', length: 30, default: 'DRAFT' })
  status: string

  @Column({ type: 'text', nullable: true })
  notes: string | null

  @Column({ type: 'uuid', nullable: true })
  approved_by: string | null

  @Column({ type: 'timestamp', nullable: true })
  approved_at: Date | null

  @OneToMany(() => 'PurchaseRequestItemEntity' as any, 'purchase_request')
  items: any[]

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}