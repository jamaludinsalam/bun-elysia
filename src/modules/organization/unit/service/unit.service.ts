// src/modules/organization/company/service/unit.service.ts
import { Repository, DataSource } from 'typeorm'
import { UnitEntity } from '../entities/unit.entity'

export interface CreateUnitDto {
  company_id: string
  name: string
  code?: string
  address?: string
}

export interface UpdateUnitDto {
  name?: string
  code?: string
  address?: string
  is_active?: boolean
}

export class UnitService {
  private repo: Repository<UnitEntity>

  constructor(dataSource: DataSource) {
    this.repo = dataSource.getRepository(UnitEntity)
  }

  async findAll(companyId?: string): Promise<UnitEntity[]> {
    const where = companyId ? { company_id: companyId } : {}
    return this.repo.find({
      where,
      relations: {
        company: true
      },
      order: { created_at: 'DESC' }
    })
  }

  async findById(id: string): Promise<UnitEntity | null> {
    return this.repo.findOne({
      where: { id },
      relations: {
        company: true
      },
    })
  }

  async findByCompany(companyId: string): Promise<UnitEntity[]> {
    return this.repo.find({
      where: { company_id: companyId },
      order: { name: 'ASC' }
    })
  }

  async create(dto: CreateUnitDto): Promise<UnitEntity> {
    const unit = this.repo.create(dto)
    return this.repo.save(unit)
  }

  async update(id: string, dto: UpdateUnitDto): Promise<UnitEntity | null> {
    await this.repo.update(id, dto)
    return this.findById(id)
  }

  async remove(id: string): Promise<void> {
    await this.repo.delete(id)
  }
}