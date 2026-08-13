// src/modules/bengkel/job-standard/service/job-standard.service.ts
import { Repository, DataSource } from 'typeorm'
import { JobStandardEntity } from '../entities/job-standard.entity'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export interface CreateJobStandardDto {
  company_id: string
  code: string
  name: string
  category: 'service' | 'part'
  standard_minutes: number
  unit_price?: number
}

export interface UpdateJobStandardDto {
  code?: string
  name?: string
  category?: 'service' | 'part'
  standard_minutes?: number
  unit_price?: number
  is_active?: boolean
}

export class JobStandardService {
  private repo: Repository<JobStandardEntity>

  constructor(dataSource: DataSource) {
    this.repo = dataSource.getRepository(JobStandardEntity)
  }

  async findAll(companyId: string, category?: string): Promise<JobStandardEntity[]> {
    const where: any = { company_id: companyId, is_active: true }
    if (category) where.category = category

    return this.repo.find({ where, order: { name: 'ASC' } })
  }

  async findById(id: string, companyId: string): Promise<JobStandardEntity | null> {
    return this.repo.findOne({ where: { id, company_id: companyId } })
  }

  async create(dto: CreateJobStandardDto): Promise<JobStandardEntity> {
    const existing = await this.repo.findOne({
      where: { company_id: dto.company_id, code: dto.code }
    })
    if (existing) throw new BusinessError(`Kode job "${dto.code}" sudah dipakai`, StatusCode.BadRequest)

    if (dto.standard_minutes <= 0) {
      throw new BusinessError('standard_minutes harus lebih dari 0', StatusCode.BadRequest)
    }

    const job = this.repo.create(dto)
    return this.repo.save(job)
  }

  async update(id: string, companyId: string, dto: UpdateJobStandardDto): Promise<JobStandardEntity | null> {
    const existing = await this.repo.findOne({ where: { id, company_id: companyId } })
    if (!existing) return null

    if (dto.code && dto.code !== existing.code) {
      const dup = await this.repo.findOne({
        where: { company_id: companyId, code: dto.code }
      })
      if (dup) throw new BusinessError(`Kode job "${dto.code}" sudah dipakai`, StatusCode.BadRequest)
    }

    await this.repo.update(id, dto)
    return this.findById(id, companyId)
  }

  async remove(id: string, companyId: string): Promise<boolean> {
    const existing = await this.repo.findOne({ where: { id, company_id: companyId } })
    if (!existing) return false

    await this.repo.update(id, { is_active: false })
    return true
  }
}