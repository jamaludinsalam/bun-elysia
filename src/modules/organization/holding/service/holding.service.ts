// src/modules/organization/company/service/holding.service.ts
import { Repository, DataSource } from 'typeorm'
import { HoldingEntity } from '../entities/holding.entity'

export interface CreateHoldingDto {
  name: string
  code: string
  address?: string
  phone?: string
}

export interface UpdateHoldingDto {
  name?: string
  code?: string
  address?: string
  phone?: string
  is_active?: boolean
}

export class HoldingService {
  private repo: Repository<HoldingEntity>

  constructor(dataSource: DataSource) {
    this.repo = dataSource.getRepository(HoldingEntity)
  }

  async findAll(): Promise<HoldingEntity[]> {
    return this.repo.find({
      relations: {
        companies: true
      },
      order: { created_at: 'DESC' }
    })
  }

  async findById(id: string): Promise<HoldingEntity | null> {
    return this.repo.findOne({
      where: { id },
      relations: {
        companies: true
      },
    })
  }

  async findByCode(code: string): Promise<HoldingEntity | null> {
    return this.repo.findOne({ where: { code } })
  }

  async create(dto: CreateHoldingDto): Promise<HoldingEntity> {
    const holding = this.repo.create(dto)
    return this.repo.save(holding)
  }

  async update(id: string, dto: UpdateHoldingDto): Promise<HoldingEntity | null> {
    await this.repo.update(id, dto)
    return this.findById(id)
  }

  async remove(id: string): Promise<void> {
    await this.repo.delete(id)
  }
}