// src/modules/bengkel/checklist-template/entities/checklist-template.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, OneToMany, CreateDateColumn, UpdateDateColumn } from 'typeorm'

@Entity('checklist_templates')
@Index(['company_id', 'name'], { unique: true })
export class ChecklistTemplateEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  // Multi-tenant: template milik satu company (bengkel)
  @Column({ type: 'uuid' })
  company_id: string

  // Nama template (misal: "Inspeksi Kendaraan Masuk")
  @Column({ type: 'varchar', length: 150 })
  name: string

  // Kode singkat (misal: "INS-001")
  @Column({ type: 'varchar', length: 50, nullable: true })
  code: string

  @Column({ type: 'boolean', default: true })
  is_default: boolean

  @Column({ type: 'boolean', default: true })
  is_active: boolean

  @OneToMany(() => 'ChecklistTemplateItemEntity' as any, 'template')
  items: any[]

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}