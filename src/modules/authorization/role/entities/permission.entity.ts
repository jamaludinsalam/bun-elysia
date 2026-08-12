// src/modules/authorization/role/entities/permission.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm'

import { RolePermissionEntity } from './role-permission.entity'

export type PermissionScope = 'own' | 'unit' | 'company' | 'holding'

@Entity('permissions')
export class PermissionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'varchar', length: 50 })
  resource: string // service_order, purchase_request, employee

  @Column({ type: 'varchar', length: 50 })
  action: string // create, read, update, delete, approve, export

  @Column({ type: 'varchar', length: 20, default: 'own' })
  scope: PermissionScope

  @OneToMany(() => 'RolePermissionEntity' as any, 'permission')
  role_permissions: any[]

  @Column({ type: 'text', nullable: true })
  description: string
}