// src/modules/bengkel/stock-part/service/stock-part.service.ts
import { Repository, DataSource } from 'typeorm'
import { PartEntity } from '../entities/part.entity'
import { StockMovementEntity } from '../entities/stock-movement.entity'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export interface CreatePartDto {
  company_id: string
  part_no: string
  name: string
  category?: string
  unit?: string
  initial_stock?: number
  min_stock?: number
  purchase_price?: number
  selling_price?: number
  location?: string
}

export interface UpdatePartDto {
  part_no?: string
  name?: string
  category?: string
  unit?: string
  min_stock?: number
  purchase_price?: number
  selling_price?: number
  location?: string
  is_active?: boolean
}

export interface StockInDto {
  qty: number
  reason?: 'purchase_received' | 'adjustment' | 'return' | 'initial_stock'
  reference_type?: string
  reference_id?: string
  notes?: string
}

export interface StockOutDto {
  qty: number
  reason?: 'service_order_used' | 'adjustment' | 'return'
  reference_type?: string
  reference_id?: string
  notes?: string
}

export class StockPartService {
  private partRepo: Repository<PartEntity>
  private movementRepo: Repository<StockMovementEntity>

  constructor(dataSource: DataSource) {
    this.partRepo = dataSource.getRepository(PartEntity)
    this.movementRepo = dataSource.getRepository(StockMovementEntity)
  }

  async findAll(companyId: string, search?: string, lowStockOnly?: boolean): Promise<PartEntity[]> {
    const qb = this.partRepo.createQueryBuilder('p')
      .where('p.company_id = :companyId', { companyId })
      .andWhere('p.is_active = true')

    if (search) {
      qb.andWhere('(p.name ILIKE :search OR p.part_no ILIKE :search)', { search: `%${search}%` })
    }
    if (lowStockOnly) {
      qb.andWhere('p.stock_qty <= p.min_stock')
    }

    return qb.orderBy('p.name', 'ASC').getMany()
  }

  async findById(id: string, companyId: string): Promise<PartEntity | null> {
    return this.partRepo.findOne({ where: { id, company_id: companyId } })
  }

  async create(dto: CreatePartDto): Promise<PartEntity> {
    const existing = await this.partRepo.findOne({
      where: { company_id: dto.company_id, part_no: dto.part_no }
    })
    if (existing) throw new BusinessError(`Part no "${dto.part_no}" sudah terdaftar`, StatusCode.BadRequest)

    const initialStock = dto.initial_stock ?? 0
    const part = this.partRepo.create({
      company_id: dto.company_id,
      part_no: dto.part_no,
      name: dto.name,
      category: dto.category,
      unit: dto.unit ?? 'pcs',
      stock_qty: initialStock,
      min_stock: dto.min_stock ?? 0,
      purchase_price: dto.purchase_price ?? 0,
      selling_price: dto.selling_price ?? 0,
      location: dto.location
    })

    await this.partRepo.manager.transaction(async (manager) => {
      const saved = await manager.save(part)
      if (initialStock > 0) {
        await manager.save(manager.create(StockMovementEntity, {
          company_id: dto.company_id,
          part_id: saved.id,
          movement_type: 'IN',
          qty: initialStock,
          before_qty: 0,
          after_qty: initialStock,
          reason: 'initial_stock',
          notes: 'Stok awal saat part didaftarkan'
        }))
      }
    })

    const saved = await this.findById(part.id, dto.company_id)
    return saved!
  }

  async update(id: string, companyId: string, dto: UpdatePartDto): Promise<PartEntity | null> {
    const existing = await this.partRepo.findOne({ where: { id, company_id: companyId } })
    if (!existing) return null

    if (dto.part_no && dto.part_no !== existing.part_no) {
      const dup = await this.partRepo.findOne({
        where: { company_id: companyId, part_no: dto.part_no }
      })
      if (dup) throw new BusinessError(`Part no "${dto.part_no}" sudah terdaftar`, StatusCode.BadRequest)
    }

    await this.partRepo.update(id, dto)
    return this.findById(id, companyId)
  }

  async remove(id: string, companyId: string): Promise<boolean> {
    const existing = await this.partRepo.findOne({ where: { id, company_id: companyId } })
    if (!existing) return false

    await this.partRepo.update(id, { is_active: false })
    return true
  }

  /** Stok masuk: tambah qty + catat mutasi IN */
  async stockIn(id: string, companyId: string, dto: StockInDto, userId: string): Promise<PartEntity> {
    if (dto.qty <= 0) throw new BusinessError('qty harus lebih dari 0', StatusCode.BadRequest)

    return this.partRepo.manager.transaction(async (manager) => {
      const part = await manager.findOne(PartEntity, {
        where: { id, company_id: companyId }
      })
      if (!part) throw new BusinessError('Part not found', StatusCode.NotFound)

      const beforeQty = part.stock_qty
      const afterQty = beforeQty + dto.qty

      await manager.update(PartEntity, part.id, { stock_qty: afterQty })
      await manager.save(manager.create(StockMovementEntity, {
        company_id: companyId,
        part_id: part.id,
        movement_type: 'IN',
        qty: dto.qty,
        before_qty: beforeQty,
        after_qty: afterQty,
        reason: dto.reason ?? 'adjustment',
        reference_type: dto.reference_type,
        reference_id: dto.reference_id,
        notes: dto.notes,
        created_by: userId
      }))

      return (await manager.findOne(PartEntity, { where: { id, company_id: companyId } }))!
    })
  }

  /** Stok keluar: kurangi qty (validasi cukup) + catat mutasi OUT */
  async stockOut(id: string, companyId: string, dto: StockOutDto, userId: string): Promise<PartEntity> {
    if (dto.qty <= 0) throw new BusinessError('qty harus lebih dari 0', StatusCode.BadRequest)

    return this.partRepo.manager.transaction(async (manager) => {
      const part = await manager.findOne(PartEntity, {
        where: { id, company_id: companyId }
      })
      if (!part) throw new BusinessError('Part not found', StatusCode.NotFound)

      if (part.stock_qty < dto.qty) {
        throw new BusinessError(
          `Stok tidak cukup. Tersedia ${part.stock_qty} ${part.unit}, diminta ${dto.qty}`,
          StatusCode.BadRequest
        )
      }

      const beforeQty = part.stock_qty
      const afterQty = beforeQty - dto.qty

      await manager.update(PartEntity, part.id, { stock_qty: afterQty })
      await manager.save(manager.create(StockMovementEntity, {
        company_id: companyId,
        part_id: part.id,
        movement_type: 'OUT',
        qty: dto.qty,
        before_qty: beforeQty,
        after_qty: afterQty,
        reason: dto.reason ?? 'adjustment',
        reference_type: dto.reference_type,
        reference_id: dto.reference_id,
        notes: dto.notes,
        created_by: userId
      }))

      return (await manager.findOne(PartEntity, { where: { id, company_id: companyId } }))!
    })
  }

  async findMovements(partId: string, companyId: string): Promise<StockMovementEntity[]> {
    const part = await this.partRepo.findOne({ where: { id: partId, company_id: companyId } })
    if (!part) return []

    return this.movementRepo.find({
      where: { part_id: partId, company_id: companyId },
      order: { created_at: 'DESC' }
    })
  }
}