// src/modules/organization/company/service/company.service.ts
import { Repository, DataSource } from 'typeorm'
import { CompanyEntity } from '../entities/company.entity'

export interface CreateCompanyDto {
  holding_id: string
  name: string
  code: string
  type?: string
  address?: string
}

export interface UpdateCompanyDto {
  name?: string
  code?: string
  type?: string
  address?: string
  is_active?: boolean
}

export class CompanyService {
  private repo: Repository<CompanyEntity>

  constructor(dataSource: DataSource) {
    this.repo = dataSource.getRepository(CompanyEntity)
  }

  async findAll(): Promise<CompanyEntity[]> {
    return this.repo.find({
      relations: {
        holding: true,
        units: true,
      },
      order: { created_at: 'DESC' }
    })
  }

  async findById(id: string): Promise<CompanyEntity | null> {
    return this.repo.findOne({
      where: { id },
      relations: {
        holding: true,
        units: true,
      },
    })
  }

  async findByCode(code: string): Promise<CompanyEntity | null> {
    return this.repo.findOne({ where: { code } })
  }

  async create(dto: CreateCompanyDto): Promise<CompanyEntity> {
    const company = this.repo.create(dto)
    return this.repo.save(company)
  }

  async update(id: string, dto: UpdateCompanyDto): Promise<CompanyEntity | null> {
    await this.repo.update(id, dto)
    return this.findById(id)
  }

  async setLogoUrl(id: string, logoUrl: string): Promise<CompanyEntity | null> {
    await this.repo.update(id, { logo_url: logoUrl })
    return this.findById(id)
  }

  async clearLogoUrl(id: string): Promise<CompanyEntity | null> {
    await this.repo.update(id, { logo_url: null })
    return this.findById(id)
  }

  async remove(id: string): Promise<void> {
    await this.repo.delete(id)
  }
}