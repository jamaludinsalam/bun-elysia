// src/modules/bengkel/checklist-template/entities/checklist-template-item.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, ManyToOne, JoinColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm'

@Entity('checklist_template_items')
@Index(['template_id'])
export class ChecklistTemplateItemEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  template_id: string

  @ManyToOne(() => 'ChecklistTemplateEntity' as any, 'items')
  @JoinColumn({ name: 'template_id' })
  template: any

  // Label item standar (misal: "Cek KM", "Cek air radiator", "Cek tekanan angin")
  @Column({ type: 'varchar', length: 150 })
  label: string

  // Urutan tampil
  @Column({ type: 'int', default: 0 })
  sort_order: number

  @Column({ type: 'boolean', default: true })
  is_active: boolean

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}