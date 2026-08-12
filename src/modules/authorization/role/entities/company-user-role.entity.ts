// src/modules/authorization/role/entities/company-user-role.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, Unique, CreateDateColumn } from 'typeorm'


@Entity('company_user_roles')
@Unique(['company_id', 'user_id']) // 1 user 1 role per company
export class CompanyUserRoleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' , nullable: true})
  company_id: string | any

  @ManyToOne(() => 'CompanyEntity' as any, { nullable: true })
  @JoinColumn({ name: 'company_id' })
  company: any

  @Column({ type: 'uuid' })
  user_id: string

  @ManyToOne(() => 'UserEntity' as any)
  @JoinColumn({ name: 'user_id' })
  user: any

  @Column({ type: 'uuid' })
  role_id: string

  @ManyToOne(() => 'RoleEntity' as any)
  @JoinColumn({ name: 'role_id' })
  role: any

  @Column({ type: 'boolean', default: false })
  is_primary: boolean // company utama karyawan

  @Column({ type: 'date', nullable: true })
  assigned_at: Date

  @CreateDateColumn()
  created_at: Date
}