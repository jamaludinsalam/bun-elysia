// src/modules/purchasing/supplier/service/supplier.service.ts
import { Repository, DataSource } from 'typeorm'
import { SupplierEntity } from '../entities/supplier.entity'
import { SupplierPriceListEntity } from '../entities/supplier-price-list.entity'
import { SupplierPriceHistoryEntity } from '../entities/supplier-price-history.entity'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export interface CreateSupplierDto {
  company_id: string
  code: string
  name: string
  contact_person?: string
  phone?: string
  email?: string
  address?: string
  npwp?: string
}

export interface UpdateSupplierDto {
  code?: string
  name?: string
  contact_person?: string
  phone?: string
  email?: string
  address?: string
  npwp?: string
  is_active?: boolean
}

export interface CreatePriceListDto {
  company_id: string
  supplier_id: string
  part_id?: string
  part_no?: string
  part_name: string
  unit?: string
  unit_price: number
  valid_from?: string
  valid_to?: string
}

export interface UpdatePriceListDto {
  part_id?: string
  part_no?: string
  part_name?: string
  unit?: string
  unit_price?: number
  valid_from?: string
  valid_to?: string
  is_active?: boolean
}

export class SupplierService {
  private supplierRepo: Repository<SupplierEntity>
  private priceRepo: Repository<SupplierPriceListEntity>
  private historyRepo: Repository<SupplierPriceHistoryEntity>

  constructor(dataSource: DataSource) {
    this.supplierRepo = dataSource.getRepository(SupplierEntity)
    this.priceRepo = dataSource.getRepository(SupplierPriceListEntity)
    this.historyRepo = dataSource.getRepository(SupplierPriceHistoryEntity)
  }

  // ─── Supplier ───
  async findAll(companyId: string, search?: string): Promise<SupplierEntity[]> {
    const qb = this.supplierRepo.createQueryBuilder('s')
      .where('s.company_id = :companyId', { companyId })
      .andWhere('s.is_active = true')
    if (search) {
      qb.andWhere('(s.name ILIKE :search OR s.code ILIKE :search)', { search: `%${search}%` })
    }
    return qb.orderBy('s.name', 'ASC').getMany()
  }

  /** Untuk pimpinan_holding: semua supplier lintas company. */
  async findAllAll(search?: string): Promise<SupplierEntity[]> {
    const qb = this.supplierRepo.createQueryBuilder('s')
      .where('s.is_active = true')
    if (search) {
      qb.andWhere('(s.name ILIKE :search OR s.code ILIKE :search)', { search: `%${search}%` })
    }
    return qb.orderBy('s.name', 'ASC').getMany()
  }

  async findById(id: string, companyId: string): Promise<SupplierEntity | null> {
    return this.supplierRepo.findOne({
      where: { id, company_id: companyId },
      relations: { price_lists: true }
    })
  }

  /** Untuk pimpinan_holding: cari tanpa filter company. */
  async findByIdAll(id: string): Promise<SupplierEntity | null> {
    return this.supplierRepo.findOne({
      where: { id },
      relations: { price_lists: true }
    })
  }

  async create(dto: CreateSupplierDto): Promise<SupplierEntity> {
    const existing = await this.supplierRepo.findOne({
      where: { company_id: dto.company_id, code: dto.code }
    })
    if (existing) throw new BusinessError(`Kode supplier "${dto.code}" sudah dipakai`, StatusCode.BadRequest)

    const supplier = this.supplierRepo.create(dto)
    return this.supplierRepo.save(supplier)
  }

  async update(id: string, companyId: string, dto: UpdateSupplierDto): Promise<SupplierEntity | null> {
    const existing = await this.supplierRepo.findOne({ where: { id, company_id: companyId } })
    if (!existing) return null

    if (dto.code && dto.code !== existing.code) {
      const dup = await this.supplierRepo.findOne({ where: { company_id: companyId, code: dto.code } })
      if (dup) throw new BusinessError(`Kode supplier "${dto.code}" sudah dipakai`, StatusCode.BadRequest)
    }

    await this.supplierRepo.update(id, dto)
    return this.findById(id, companyId)
  }

  async remove(id: string, companyId: string): Promise<boolean> {
    const existing = await this.supplierRepo.findOne({ where: { id, company_id: companyId } })
    if (!existing) return false
    await this.supplierRepo.update(id, { is_active: false })
    return true
  }

  // ─── Price List ───
  async listPrices(supplierId: string, companyId: string): Promise<SupplierPriceListEntity[]> {
    const supplier = await this.supplierRepo.findOne({ where: { id: supplierId, company_id: companyId } })
    if (!supplier) throw new BusinessError('Supplier tidak ditemukan', StatusCode.NotFound)

    const prices = await this.priceRepo.find({
      where: { supplier_id: supplierId, is_active: true },
      order: { part_name: 'ASC' }
    })
    prices.forEach((p) => (p.unit_price = Number(p.unit_price)))
    return prices
  }

  /** Untuk pimpinan_holding: daftar harga tanpa filter company. */
  async listPricesAll(supplierId: string): Promise<SupplierPriceListEntity[]> {
    const prices = await this.priceRepo.find({
      where: { supplier_id: supplierId, is_active: true },
      order: { part_name: 'ASC' }
    })
    prices.forEach((p) => (p.unit_price = Number(p.unit_price)))
    return prices
  }

  async createPrice(dto: CreatePriceListDto): Promise<SupplierPriceListEntity> {
    const supplier = await this.supplierRepo.findOne({
      where: { id: dto.supplier_id, company_id: dto.company_id }
    })
    if (!supplier) throw new BusinessError('Supplier tidak ditemukan', StatusCode.NotFound)

    const price = this.priceRepo.create({
      company_id: dto.company_id,
      supplier_id: dto.supplier_id,
      part_id: dto.part_id,
      part_no: dto.part_no,
      part_name: dto.part_name,
      unit: dto.unit ?? 'pcs',
      unit_price: dto.unit_price,
      valid_from: dto.valid_from,
      valid_to: dto.valid_to
    })
    const saved = await this.priceRepo.save(price)
    saved.unit_price = Number(saved.unit_price)
    return saved
  }

  async updatePrice(
    id: string,
    supplierId: string,
    companyId: string,
    dto: UpdatePriceListDto,
    changedBy?: string
  ): Promise<SupplierPriceListEntity | null> {
    const existing = await this.priceRepo.findOne({
      where: { id, supplier_id: supplierId, company_id: companyId }
    })
    if (!existing) return null

    // Catat riwayat jika harga berubah
    if (dto.unit_price !== undefined && Number(dto.unit_price) !== Number(existing.unit_price)) {
      await this.historyRepo.save(this.historyRepo.create({
        company_id: companyId,
        supplier_id: supplierId,
        price_list_id: existing.id,
        part_id: existing.part_id,
        part_no: existing.part_no,
        part_name: dto.part_name ?? existing.part_name,
        old_price: Number(existing.unit_price),
        new_price: Number(dto.unit_price),
        changed_by: changedBy
      }))
    }

    await this.priceRepo.update(id, dto)
    const updated = await this.priceRepo.findOne({ where: { id } })
    if (updated) updated.unit_price = Number(updated.unit_price)
    return updated
  }

  async removePrice(id: string, supplierId: string, companyId: string): Promise<boolean> {
    const existing = await this.priceRepo.findOne({
      where: { id, supplier_id: supplierId, company_id: companyId }
    })
    if (!existing) return false
    await this.priceRepo.update(id, { is_active: false })
    return true
  }

  async priceHistory(supplierId: string, companyId: string): Promise<SupplierPriceHistoryEntity[]> {
    return this.historyRepo.find({
      where: { supplier_id: supplierId, company_id: companyId },
      order: { created_at: 'DESC' }
    })
  }

  /** Untuk pimpinan_holding: riwayat harga tanpa filter company. */
  async priceHistoryAll(supplierId: string): Promise<SupplierPriceHistoryEntity[]> {
    return this.historyRepo.find({
      where: { supplier_id: supplierId },
      order: { created_at: 'DESC' }
    })
  }
}