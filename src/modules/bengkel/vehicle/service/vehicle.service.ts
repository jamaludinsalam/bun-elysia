// src/modules/bengkel/vehicle/service/vehicle.service.ts
import { Repository, DataSource } from 'typeorm'
import { VehicleEntity } from '../entities/vehicle.entity'
import { CustomerEntity } from '../../customer/entities/customer.entity'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export interface CreateVehicleDto {
  company_id: string
  customer_id: string
  nomor_rangka: string
  nomor_mesin?: string
  plat_no?: string
  merk?: string
  model?: string
  tahun?: number
  warna?: string
  kilometer?: number
}

export interface UpdateVehicleDto {
  customer_id?: string
  plat_no?: string
  nomor_mesin?: string
  merk?: string
  model?: string
  tahun?: number
  warna?: string
  kilometer?: number
  is_active?: boolean
}

export class VehicleService {
  private repo: Repository<VehicleEntity>
  private customerRepo: Repository<CustomerEntity>

  constructor(dataSource: DataSource) {
    this.repo = dataSource.getRepository(VehicleEntity)
    this.customerRepo = dataSource.getRepository(CustomerEntity)
  }

  async findAll(companyId: string, customerId?: string): Promise<VehicleEntity[]> {
    const where: any = { company_id: companyId }
    if (customerId) where.customer_id = customerId

    return this.repo.find({
      where,
      relations: { customer: true },
      order: { created_at: 'DESC' }
    })
  }

  async findById(id: string, companyId: string): Promise<VehicleEntity | null> {
    return this.repo.findOne({
      where: { id, company_id: companyId },
      relations: { customer: true }
    })
  }

  async create(dto: CreateVehicleDto): Promise<VehicleEntity> {
    const customer = await this.customerRepo.findOne({
      where: { id: dto.customer_id, company_id: dto.company_id }
    })
    if (!customer) {
      throw new BusinessError('Customer tidak ditemukan atau bukan milik company ini', StatusCode.NotFound)
    }

    const existing = await this.repo.findOne({
      where: { company_id: dto.company_id, nomor_rangka: dto.nomor_rangka }
    })
    if (existing) {
      throw new BusinessError('Nomor rangka sudah terdaftar', StatusCode.Conflict)
    }

    const vehicle = this.repo.create(dto)
    return this.repo.save(vehicle)
  }

  async update(id: string, companyId: string, dto: UpdateVehicleDto): Promise<VehicleEntity | null> {
    const existing = await this.repo.findOne({ where: { id, company_id: companyId } })
    if (!existing) return null

    if (dto.customer_id) {
      const customer = await this.customerRepo.findOne({
        where: { id: dto.customer_id, company_id: companyId }
      })
      if (!customer) {
        throw new BusinessError('Customer tidak ditemukan atau bukan milik company ini', StatusCode.NotFound)
      }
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