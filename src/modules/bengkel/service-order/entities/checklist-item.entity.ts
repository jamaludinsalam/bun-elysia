// src/modules/bengkel/service-order/entities/checklist-item.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm'

@Entity('checklist_items')
@Index(['company_id'])
export class ChecklistItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  company_id: string

  @Column({ type: 'uuid' })
  service_order_id: string

  @ManyToOne(() => 'ServiceOrderEntity' as any, 'checklist_items')
  @JoinColumn({ name: 'service_order_id' })
  service_order: any

  // Snapshot label kondisi (misal: "Rem", "Ban", "Oli") — bukan join ke template live
  @Column({ type: 'varchar', length: 100 })
  label: string

  // Referensi asal item template standar (nullable untuk item manual)
  @Column({ type: 'uuid', nullable: true })
  template_item_id: string

  // 'OK' | 'NOT_OK' | 'NA'
  @Column({ type: 'varchar', length: 10, default: 'OK' })
  result: string

  @Column({ type: 'text', nullable: true })
  notes: string

  // Employee/user yang melakukan checklist
  @Column({ type: 'uuid', nullable: true })
  checked_by: string

  @CreateDateColumn()
  created_at: Date
}