// src/modules/organization/job-position/entities/job-position.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToMany, CreateDateColumn, UpdateDateColumn } from 'typeorm'


@Entity('job_positions')
export class JobPositionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid', nullable: true })
  company_id: string // null = global (bisa dipakai semua anak usaha)

  @ManyToOne(() => 'CompanyEntity' as any, { nullable: true })
  @JoinColumn({ name: 'company_id' })
  company: any

  @Column({ type: 'varchar', length: 100 })
  name: string // "Kepala Bengkel", "Mekanik Senior"

  @Column({ type: 'varchar', length: 20, unique: true })
  code: string // "KB", "MS", "SA"

  @Column({ type: 'varchar', length: 50, nullable: true })
  department: string // "Workshop", "Finance", "HR"

  @Column({ type: 'int', default: 1 })
  level: number // 1–10, untuk approval hierarchy

  @Column({ type: 'uuid', nullable: true })
  parent_id: string  // atasan langsung (self-referencing)

  @ManyToOne(() => 'JobPositionEntity' as any, { nullable: true })
  @JoinColumn({ name: 'parent_id' })
  parent: any

  @OneToMany(() => 'JobPositionEntity' as any, 'parent')
  subordinates: any[]

  @Column({ type: 'text', nullable: true })
  description: string

  @Column({ type: 'boolean', default: true })
  is_active: boolean

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}