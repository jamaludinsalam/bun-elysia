// src/modules/identity/employee/service/employee.service.ts
import { Repository, DataSource, DeepPartial } from 'typeorm'
import { EmployeeEntity } from '../entities/employee.entity'
import { EmployeePositionHistoryEntity } from '../entities/employee-position-history.entity'
import { FieldEncryptionService } from '../../../../infrastructure/encryption/field-encryption.service'
import { environment } from '../../../../config/environtment.constant'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'
import { UserEntity } from '../../user/entities/user.entity'
import { CompanyUserRoleEntity } from '../../../authorization/role/entities/company-user-role.entity'

export interface CreateEmployeeDto {
  user_id: string
  full_name: string
  nik: string
  npwp?: string
  bpjs_kesehatan?: string
  bpjs_ketenagakerjaan?: string
  bank_name?: string
  bank_account_no?: string
  bank_account_holder?: string
  job_position_id?: string
  job_title?: string
  hire_date: Date
  resignation_date?: Date
}

export interface UpdateJobPositionDto {
  job_position_id: string
  reason: string // "promotion", "demotion", "mutation"
  notes?: string
}

export class EmployeeService {
  private repo: Repository<EmployeeEntity>
  private historyRepo: Repository<EmployeePositionHistoryEntity>
  private userRepo: Repository<UserEntity>
  private curRepo: Repository<CompanyUserRoleEntity>
  private crypto: FieldEncryptionService

  constructor(dataSource: DataSource) {
    this.repo = dataSource.getRepository(EmployeeEntity)
    this.historyRepo = dataSource.getRepository(EmployeePositionHistoryEntity)
    this.userRepo = dataSource.getRepository(UserEntity)
    this.curRepo = dataSource.getRepository(CompanyUserRoleEntity)
    this.crypto = new FieldEncryptionService(environment.fieldEncryptionKey!)
  }

  /**
   * Resolve company tempat employee bernaung.
   * Employee tidak punya kolom company_id — company melekat via user's PRIMARY role
   * di `company_user_role`. Dipakai untuk object key foto employee.
   */
  async getCompanyId(employeeId: string): Promise<string> {
    const employee = await this.repo.findOne({ where: { id: employeeId } })
    if (!employee) throw new BusinessError('Employee tidak ditemukan', StatusCode.NotFound)
    if (!employee.user_id) throw new BusinessError('Employee belum terhubung ke user', StatusCode.Forbidden)

    const primary = await this.curRepo.findOne({
      where: { user_id: employee.user_id, is_primary: true },
    })
    if (!primary?.company_id) {
      throw new BusinessError('Employee belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)
    }
    return primary.company_id
  }

  async findAll(): Promise<EmployeeEntity[] | []> {
    return await this.repo.find({
      relations: {
        job_position: true,
        position_histories: {
            job_position: true
        },
      }
    })
  }

  async findById(id: string): Promise<EmployeeEntity | null> {
    return this.repo.findOne({
      where: { id },
      relations: {
        job_position: true,
        position_histories: {
            job_position: true
        },
      }
    })
  }

  // ─── CREATE EMPLOYEE ───
  async create(dto: CreateEmployeeDto): Promise<EmployeeEntity> {
    const user = await this.userRepo.findOne({ where: { id: dto.user_id } })
    if (!user) {
      throw new BusinessError('User tidak ditemukan', StatusCode.NotFound)
    }

    const data: DeepPartial<EmployeeEntity> = {
      user_id: dto.user_id,
      full_name: dto.full_name,
      nik_encrypted: this.crypto.serialize(this.crypto.encrypt(dto.nik)),
      ...(dto.npwp ? { npwp_encrypted: this.crypto.serialize(this.crypto.encrypt(dto.npwp)) } : {}),
      ...(dto.bpjs_kesehatan ? { bpjs_kesehatan_encrypted: this.crypto.serialize(this.crypto.encrypt(dto.bpjs_kesehatan)) } : {}),
      ...(dto.bpjs_ketenagakerjaan ? { bpjs_ketenagakerjaan_encrypted: this.crypto.serialize(this.crypto.encrypt(dto.bpjs_ketenagakerjaan)) } : {}),
      bank_name: dto.bank_name,
      ...(dto.bank_account_no ? { bank_account_no_encrypted: this.crypto.serialize(this.crypto.encrypt(dto.bank_account_no)) } : {}),
      bank_account_holder: dto.bank_account_holder,
      job_position_id: dto.job_position_id,
      job_title: dto.job_title,
      hire_date: dto.hire_date,
      resignation_date: dto.resignation_date,
      is_active: true
    }

    const employee = this.repo.create(data)

    const saved = await this.repo.save(employee)

    if (dto.job_position_id) {
      await this.historyRepo.save({
        employee_id: saved.id,
        job_position_id: dto.job_position_id,
        started_at: dto.hire_date,
        reason: 'new_hire'
      })
    }

    const result = await this.findById(saved.id)
    if (!result) {
      throw new BusinessError('Gagal memuat employee setelah disimpan', StatusCode.InternalServerError)
    }
    return result
  }

  // ─── NAik JABATAN ───
  async updateJobPosition(
    employeeId: string,
    dto: UpdateJobPositionDto
  ): Promise<EmployeeEntity | null> {
    const employee = await this.repo.findOne({ where: { id: employeeId } })
    if (!employee) return null

    // 1. Tutup history jabatan lama (kalau ada)
    if (employee.job_position_id) {
      await this.historyRepo.update(
        { 
            employee_id: employeeId,
            job_position_id: employee.job_position_id,
        },
        { ended_at: new Date() }
      )
    }

    // 2. Buat history jabatan baru
    await this.historyRepo.save({
      employee_id: employeeId,
      job_position_id: dto.job_position_id,
      started_at: new Date(),
      reason: dto.reason,
      notes: dto.notes
    })

    // 3. Update employee dengan jabatan baru
    await this.repo.update(employeeId, {
      job_position_id: dto.job_position_id,
      updated_at: new Date()
    })

    return this.findById(employeeId)
  }

  async getPositionHistory(employeeId: string): Promise<EmployeePositionHistoryEntity[]> {
    return this.historyRepo.find({
      where: { employee_id: employeeId },
      relations: {
        job_position: true
      },
      order: { started_at: 'DESC' }
    })
  }
}