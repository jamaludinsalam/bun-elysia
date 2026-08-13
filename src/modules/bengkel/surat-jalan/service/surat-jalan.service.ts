// src/modules/bengkel/surat-jalan/service/surat-jalan.service.ts
import { Repository, DataSource, Like } from 'typeorm'
import { SuratJalanEntity } from '../entities/surat-jalan.entity'
import { ServiceOrderEntity } from '../../service-order/entities/service-order.entity'
import { ServiceOrderItemEntity } from '../../service-order/entities/service-order-item.entity'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export interface CreateSuratJalanDto {
  company_id: string
  service_order_id: string
  notes?: string
  created_by?: string
}

export class SuratJalanService {
  private sjRepo: Repository<SuratJalanEntity>
  private orderRepo: Repository<ServiceOrderEntity>
  private itemRepo: Repository<ServiceOrderItemEntity>

  constructor(dataSource: DataSource) {
    this.sjRepo = dataSource.getRepository(SuratJalanEntity)
    this.orderRepo = dataSource.getRepository(ServiceOrderEntity)
    this.itemRepo = dataSource.getRepository(ServiceOrderItemEntity)
  }

  private async getOwnedSj(companyId: string, id: string): Promise<SuratJalanEntity> {
    const sj = await this.sjRepo.findOne({
      where: { id, company_id: companyId },
      relations: { service_order: true, customer: true, vehicle: true }
    })
    if (!sj) throw new BusinessError('Surat jalan tidak ditemukan', StatusCode.NotFound)
    return sj
  }

  // Surat jalan dibuat dari order CLOSED & sudah lunas (kendaraan diserahkan ke customer)
  async create(companyId: string, dto: CreateSuratJalanDto): Promise<SuratJalanEntity> {
    const order = await this.orderRepo.findOne({
      where: { id: dto.service_order_id, company_id: companyId },
      relations: { customer: true, vehicle: true }
    })
    if (!order) throw new BusinessError('Service order tidak ditemukan', StatusCode.NotFound)

    if (order.order_status !== 'CLOSED') {
      throw new BusinessError('Surat jalan hanya bisa dibuat untuk order berstatus CLOSED', StatusCode.BadRequest)
    }
    if (order.payment_status !== 'PAID' && order.payment_status !== 'RECONCILED') {
      throw new BusinessError('Kendaraan belum lunas, surat jalan tidak bisa diterbitkan', StatusCode.BadRequest)
    }

    const existing = await this.sjRepo.findOne({
      where: { service_order_id: order.id, status: 'RELEASED' }
    })
    if (existing) throw new BusinessError('Order ini sudah punya surat jalan yang diterbitkan', StatusCode.BadRequest)

    const items = await this.itemRepo.find({
      where: { service_order_id: order.id, company_id: companyId }
    })
    const itemSnapshot = items
      .filter((i) => i.item_type === 'part')
      .map((i) => ({ description: i.description, qty: i.qty, unit: 'pcs' }))

    const sj = this.sjRepo.create({
      company_id: companyId,
      sj_no: await this.generateSjNo(companyId),
      service_order_id: order.id,
      customer_id: order.customer_id,
      vehicle_id: order.vehicle_id,
      items: itemSnapshot,
      status: 'RELEASED',
      released_at: new Date(),
      notes: dto.notes,
      created_by: dto.created_by
    })

    const saved = await this.sjRepo.save(sj)
    return this.getOwnedSj(companyId, saved.id)
  }

  async findAll(companyId: string, status?: string): Promise<SuratJalanEntity[]> {
    const where: any = { company_id: companyId }
    if (status) where.status = status

    return this.sjRepo.find({
      where,
      relations: { customer: true, vehicle: true },
      order: { created_at: 'DESC' }
    })
  }

  async findById(companyId: string, id: string): Promise<SuratJalanEntity | null> {
    return this.sjRepo.findOne({
      where: { id, company_id: companyId },
      relations: { service_order: true, customer: true, vehicle: true }
    })
  }

  async cancel(companyId: string, id: string): Promise<SuratJalanEntity | null> {
    const sj = await this.getOwnedSj(companyId, id)
    if (sj.status === 'CANCELLED') {
      throw new BusinessError('Surat jalan sudah dibatalkan', StatusCode.BadRequest)
    }

    await this.sjRepo.update(id, { status: 'CANCELLED' })
    return this.getOwnedSj(companyId, id)
  }

  private async generateSjNo(companyId: string): Promise<string> {
    const date = new Date()
    const ymd = date.toISOString().slice(0, 10).replace(/-/g, '')
    const prefix = `SJ-${ymd}-`
    const count = await this.sjRepo.count({
      where: { company_id: companyId, sj_no: Like(`${prefix}%`) }
    })
    return `${prefix}${String(count + 1).padStart(4, '0')}`
  }
}