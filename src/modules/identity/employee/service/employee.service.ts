// src/modules/identity/employee/service/employee.service.ts
import { Repository, DataSource } from 'typeorm'
import { EmployeeEntity } from '../entities/employee.entity'
import { EmployeePositionHistoryEntity } from '../entities/employee-position-history.entity'

export interface UpdateJobPositionDto {
  job_position_id: string
  reason: string // "promotion", "demotion", "mutation"
  notes?: string
}

export class EmployeeService {
  private repo: Repository<EmployeeEntity>
  private historyRepo: Repository<EmployeePositionHistoryEntity>

  constructor(dataSource: DataSource) {
    this.repo = dataSource.getRepository(EmployeeEntity)
    this.historyRepo = dataSource.getRepository(EmployeePositionHistoryEntity)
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