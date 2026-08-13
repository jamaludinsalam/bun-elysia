// src/modules/identity/employee/entities/employee.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToOne, CreateDateColumn, UpdateDateColumn, Index, OneToMany } from 'typeorm'
import { UserEntity } from '../../user/entities/user.entity'

@Entity('employees')
export class EmployeeEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  // Link ke user (bisa null kalau belum punya akun login)
  @Column({ type: 'uuid', nullable: true })
  user_id: string

  @OneToOne(() => UserEntity)
  @JoinColumn({ name: 'user_id' })
  user: UserEntity

  // ─── Data Pribadi (ENKRIPSI WAJIB) ───
  @Column({ type: 'varchar', length: 100 })
  full_name: string

  // ✅ NIK di-encrypt, disimpan sebagai JSON { ciphertext, authTag, iv }
  @Index() // Index untuk search (tapi encrypted, jadi limited)
  @Column({ type: 'text' })
  nik_encrypted: string

  @Column({ type: 'text', nullable: true })
  npwp_encrypted: string

  @Column({ type: 'text', nullable: true })
  bpjs_kesehatan_encrypted: string

  @Column({ type: 'text', nullable: true })
  bpjs_ketenagakerjaan_encrypted: string

  // ─── Data Bank (ENKRIPSI WAJIB) ───
  @Column({ type: 'varchar', length: 50, nullable: true })
  bank_name: string

 @Column({ type: 'text', nullable: true })
  bank_account_no_encrypted: string

  @Column({ type: 'varchar', length: 100, nullable: true })
  bank_account_holder: string

   // ─── Jabatan (Relasi, Bukan String!) ───
  @Column({ type: 'uuid', nullable: true })
  job_position_id: string

  @ManyToOne(() => 'JobPositionEntity' as any, { nullable: true })
  @JoinColumn({ name: 'job_position_id' })
  job_position: any

  @OneToMany(() => 'EmployeePositionHistoryEntity' as any, 'employee')
  position_histories: any[]

  @OneToMany(() => 'ServiceOrderEntity' as any, 'sa_employee')
  sa_orders: any[]

  @OneToMany(() => 'ServiceOrderEntity' as any, 'mechanic')
  mechanic_orders: any[]

  // ─── Data Pekerjaan ───
  @Column({ type: 'varchar', length: 50, nullable: true })
  job_title: string

  @Column({ type: 'date' })
  hire_date: Date

  @Column({ type: 'date', nullable: true })
  resignation_date: Date

  @Column({ type: 'boolean', default: true })
  is_active: boolean

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}