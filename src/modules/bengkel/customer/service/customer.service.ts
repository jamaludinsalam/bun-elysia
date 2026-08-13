// src/modules/bengkel/customer/service/customer.service.ts
import { Repository, DataSource } from 'typeorm'
import { CustomerEntity } from '../entities/customer.entity'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export interface CreateCustomerDto {
  company_id: string
  customer_type: 'individual' | 'corporate'
  name: string
  phone?: string
  email?: string
  address?: string
  npwp?: string
  pic_name?: string
  pic_phone?: string
}

export interface UpdateCustomerDto {
  customer_type?: 'individual' | 'corporate'
  name?: string
  phone?: string
  email?: string
  address?: string
  npwp?: string
  pic_name?: string
  pic_phone?: string
  is_active?: boolean
}

export class CustomerService {
  private repo: Repository<CustomerEntity>

  constructor(dataSource: DataSource) {
    this.repo = dataSource.getRepository(CustomerEntity)
  }

  async findAll(companyId: string): Promise<CustomerEntity[]> {
    return this.repo.find({
      where: { company_id: companyId },
      relations: { vehicles: true },
      order: { created_at: 'DESC' }
    })
  }

  async findById(id: string, companyId: string): Promise<CustomerEntity | null> {
    return this.repo.findOne({
      where: { id, company_id: companyId },
      relations: { vehicles: true }
    })
  }

  async create(dto: CreateCustomerDto): Promise<CustomerEntity> {
    if (dto.customer_type === 'corporate' && !dto.npwp) {
      throw new BusinessError('NPWP wajib diisi untuk customer corporate', StatusCode.BadRequest)
    }

    const customer = this.repo.create(dto)
    return this.repo.save(customer)
  }

  async update(id: string, companyId: string, dto: UpdateCustomerDto): Promise<CustomerEntity | null> {
    const existing = await this.repo.findOne({ where: { id, company_id: companyId } })
    if (!existing) return null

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