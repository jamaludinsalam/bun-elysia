// src/modules/authorization/role/service/role.service.ts
import { Repository, DataSource, IsNull } from 'typeorm'
import { RoleEntity } from '../entities/role.entity'
import { PermissionEntity } from '../entities/permission.entity'
import { RolePermissionEntity } from '../entities/role-permission.entity'
import { CompanyUserRoleEntity } from '../entities/company-user-role.entity'
import { EmployeeEntity } from '../../../identity/employee/entities/employee.entity'
import { FileUploadService } from '../../../file-upload/service/file-upload.service'

export interface CreateRoleDto {
  company_id?: string | null | any
  name: string
  display_name: string
  level?: number
}

export interface AssignRoleDto {
  company_id?: string | null | any
  user_id: string
  role_id: string
  is_primary?: boolean
}

export class RoleService {
  public roleRepo: Repository<RoleEntity>
  public permRepo: Repository<PermissionEntity>
  private rolePermRepo: Repository<RolePermissionEntity>
  private curRepo: Repository<CompanyUserRoleEntity>
  private employeeRepo: Repository<EmployeeEntity>
  private fileUploadService: FileUploadService

  constructor(dataSource: DataSource) {
    this.roleRepo = dataSource.getRepository(RoleEntity)
    this.permRepo = dataSource.getRepository(PermissionEntity)
    this.rolePermRepo = dataSource.getRepository(RolePermissionEntity)
    this.curRepo = dataSource.getRepository(CompanyUserRoleEntity)
    this.employeeRepo = dataSource.getRepository(EmployeeEntity)
    this.fileUploadService = new FileUploadService(dataSource)
  }

  // ─── Role CRUD ───
  async findAll(companyId?: string): Promise<RoleEntity[]> {
    const where = companyId ? { company_id: companyId } : {}
    return this.roleRepo.find({
      where,
      relations: {
        company: true
      },
      order: { level: 'ASC' }
    })
  }

  async findById(id: string): Promise<RoleEntity | null> {
    return this.roleRepo.findOne({
      where: { id },
      relations: { 
        role_permissions: {
            permission: true
        }
      } 
    })
  }

  async create(dto: CreateRoleDto): Promise<RoleEntity> {
    const role = this.roleRepo.create(dto)
    return this.roleRepo.save(role)
  }

  // ─── Permission ───
  async createPermission(data: Partial<PermissionEntity>): Promise<PermissionEntity> {
    const perm = this.permRepo.create(data)
    return this.permRepo.save(perm)
  }

  async assignPermission(roleId: string, permissionId: string, conditions?: Record<string, any>): Promise<RolePermissionEntity> {
    const rp = this.rolePermRepo.create({ role_id: roleId, permission_id: permissionId, conditions })
    return this.rolePermRepo.save(rp)
  }

  // ─── User Role Assignment ───
  async assignRoleToUser(dto: AssignRoleDto): Promise<CompanyUserRoleEntity> {
    // Handle null company_id untuk global role
    const whereCondition: any = {
      user_id: dto.user_id
    }

    if (dto.company_id) {
      whereCondition.company_id = dto.company_id
    } else {
      // Untuk global role (company_id = null), cari yang company_id IS NULL
      whereCondition.company_id = IsNull() as any
    }

    const existing = await this.curRepo.findOne({ where: whereCondition })

    if (existing) {
      existing.role_id = dto.role_id
      existing.is_primary = dto.is_primary ?? existing.is_primary
      return this.curRepo.save(existing)
    }

    const cur = this.curRepo.create({
      ...dto,
      assigned_at: new Date()
    })
    return this.curRepo.save(cur)
  }

  async getUserRoles(userId: string): Promise<CompanyUserRoleEntity[]> {
    return this.curRepo.find({
      where: { user_id: userId },
      relations: {
        company: true,
        role: {
            role_permissions: {
                permission: true
            }
        }
      }

    })
  }

  async getUserRoleInCompany(userId: string, companyId: string): Promise<CompanyUserRoleEntity | null> {
    return this.curRepo.findOne({
      where: { user_id: userId, company_id: companyId },
      relations: {
        role: {
            role_permissions: {
                permission: true
            }
        }
      }
      
    })
  }

  /**
   * Ringkasan akses user: semua role + permission ter-agregat (deduplikasi) +
   * info employee aktif (jabatan sekarang).
   * Dipakai endpoint "cek role & permission user".
   */
  async getUserAccess(userId: string): Promise<{
    user_id: string
    employee: {
      id: string | null
      full_name: string | null
      job_title: string | null
      job_position_id: string | null
      job_position_name: string | null
      department: string | null
      hire_date: string | null
      photo_url: string | null
    }
    roles: {
      id: string
      name: string
      display_name: string
      level: number
      scope: 'holding' | 'company' | 'unit' | 'own' | 'none'
      is_primary: boolean
      company_id: string | null
      company_name: string | null
    }[]
    permissions: { resource: string; action: string; scope: string; description: string | null }[]
  }> {
    const assignments = await this.curRepo.find({
      where: { user_id: userId },
      relations: {
        company: true,
        role: {
          role_permissions: {
            permission: true
          }
        }
      }
    })

    // Employee aktif sekarang (jabatan terbaru)
    const employee = await this.employeeRepo.findOne({
      where: { user_id: userId, is_active: true },
      relations: { job_position: true },
      order: { hire_date: 'DESC' }
    })

    const employeeInfo = employee
      ? {
          id: String(employee.id),
          full_name: String(employee.full_name ?? ''),
          job_title: employee.job_title ? String(employee.job_title) : null,
          job_position_id: employee.job_position_id ? String(employee.job_position_id) : null,
          job_position_name: employee.job_position?.name ? String(employee.job_position.name) : null,
          department: employee.job_position?.department ? String(employee.job_position.department) : null,
          hire_date: employee.hire_date
            ? new Date(employee.hire_date).toISOString().slice(0, 10)
            : null,
          photo_url: await this.fileUploadService.getEntityPhotoUrl('employee_photo', employee.id)
        }
      : {
          id: null,
          full_name: null,
          job_title: null,
          job_position_id: null,
          job_position_name: null,
          department: null,
          hire_date: null,
          photo_url: null
        }

    const roles = assignments.map((cur) => {
      const level = Number(cur.role?.level ?? 0)
      const scope: 'holding' | 'company' | 'unit' | 'own' | 'none' =
        level >= 10 ? 'holding' : level >= 5 ? 'company' : level >= 4 ? 'unit' : level >= 1 ? 'own' : 'none'
      return {
        id: String(cur.role?.id ?? ''),
        name: String(cur.role?.name ?? ''),
        display_name: String(cur.role?.display_name ?? ''),
        level,
        scope,
        is_primary: Boolean(cur.is_primary),
        company_id: cur.company_id ? String(cur.company_id) : null,
        company_name: cur.company?.name ? String(cur.company.name) : null
      }
    })

    // Agregasi permission dari semua role, deduplikasi per resource+action+scope
    const permMap = new Map<string, { resource: string; action: string; scope: string; description: string | null }>()
    for (const cur of assignments) {
      const rps = cur.role?.role_permissions ?? []
      for (const rp of rps) {
        const p = rp.permission
        if (!p) continue
        const key = `${p.resource}|${p.action}|${p.scope}`
        if (!permMap.has(key)) {
          permMap.set(key, {
            resource: p.resource,
            action: p.action,
            scope: p.scope,
            description: p.description ?? null
          })
        }
      }
    }

    return {
      user_id: userId,
      employee: employeeInfo,
      roles,
      permissions: Array.from(permMap.values()).sort((a, b) =>
        a.resource.localeCompare(b.resource) || a.action.localeCompare(b.action)
      )
    }
  }
}