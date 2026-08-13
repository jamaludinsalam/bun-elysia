// src/modules/bengkel/job-standard/entities/job-standard.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, CreateDateColumn, UpdateDateColumn } from 'typeorm'

@Entity('job_standards')
@Index(['company_id', 'code'], { unique: true })
export class JobStandardEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  // Multi-tenant: master data milik satu company (bengkel)
  @Column({ type: 'uuid' })
  company_id: string

  // Kode job unik per company (misal: JS-001, "Ganti Oli")
  @Column({ type: 'varchar', length: 50 })
  code: string

  @Column({ type: 'varchar', length: 200 })
  name: string

  // 'service' (jasa) | 'part' (ganti part)
  @Column({ type: 'varchar', length: 30, default: 'service' })
  category: string

  // Standar menit pengerjaan — dipakai hitung efficiency mekanik
  @Column({ type: 'int' })
  standard_minutes: number

  // Harga jasa default (opsional, dipakai saat estimasi)
  @Column({ type: 'numeric', precision: 12, scale: 2, default: 0 })
  unit_price: string | number

  @Column({ type: 'boolean', default: true })
  is_active: boolean

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}