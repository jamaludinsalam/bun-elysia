// src/modules/authorization/role/entities/role.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, OneToMany, CreateDateColumn, UpdateDateColumn } from 'typeorm'
import { CompanyEntity } from '../../../organization/company/entities/company.entity'
import { RolePermissionEntity } from './role-permission.entity'


@Entity('roles')
export class RoleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid', nullable: true })
  company_id: string // null = global role (superadmin, pimpinan holding)

  @ManyToOne(() => 'CompanyEntity' as any, { nullable: true })
  @JoinColumn({ name: 'company_id' })
  company: any

  @Column({ type: 'varchar', length: 50 })
  name: string // service_advisor, mekanik, finance

  @Column({ type: 'varchar', length: 50 })
  display_name: string

  @Column({ type: 'int', default: 1 })
  level: number // 1-10, untuk approval hierarchy

  @Column({ type: 'boolean', default: false })
  is_system: boolean // true = tidak bisa dihapus

  @OneToMany(() => 'RolePermissionEntity' as any, 'role')
  role_permissions: any[]

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}