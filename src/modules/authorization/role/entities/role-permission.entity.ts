// src/modules/authorization/role/entities/role-permission.entity.ts
import { Entity, PrimaryGeneratedColumn, ManyToOne, JoinColumn, Column } from 'typeorm'
import { RoleEntity } from './role.entity'
import { PermissionEntity } from './permission.entity'

@Entity('role_permissions')
export class RolePermissionEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  role_id: string

  @ManyToOne(() => 'RoleEntity' as any, 'role_permissions')
  @JoinColumn({ name: 'role_id' })
  role: any

  @Column({ type: 'uuid' })
  permission_id: string

  @ManyToOne(() => 'PermissionEntity' as any, 'role_permissions')
  @JoinColumn({ name: 'permission_id' })
  permission: any

  @Column({ type: 'jsonb', nullable: true })
  conditions: Record<string, any> // { max_amount: 5000000 }
}