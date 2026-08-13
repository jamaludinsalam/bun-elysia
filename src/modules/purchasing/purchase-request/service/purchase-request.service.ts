// src/modules/purchasing/purchase-request/service/purchase-request.service.ts
import { Repository, DataSource, Like } from 'typeorm'
import { PurchaseRequestEntity } from '../entities/purchase-request.entity'
import { PurchaseRequestItemEntity } from '../entities/purchase-request-item.entity'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export interface PRItemDto {
  part_id?: string
  part_no: string
  part_name: string
  unit?: string
  qty: number
  unit_price_estimate?: number
  notes?: string
}

export interface CreatePRDto {
  supplier_id?: string
  notes?: string
  items: PRItemDto[]
}

const PR_STATUS_FLOW: Record<string, string[]> = {
  DRAFT: ['SUBMITTED', 'CANCELLED'],
  SUBMITTED: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: ['CONVERTED'],
  REJECTED: [],
  CONVERTED: [],
  CANCELLED: []
}

export class PurchaseRequestService {
  private prRepo: Repository<PurchaseRequestEntity>
  private prItemRepo: Repository<PurchaseRequestItemEntity>

  constructor(dataSource: DataSource) {
    this.prRepo = dataSource.getRepository(PurchaseRequestEntity)
    this.prItemRepo = dataSource.getRepository(PurchaseRequestItemEntity)
  }

  private async generatePRNo(companyId: string): Promise<string> {
    const date = new Date()
    const ymd = date.toISOString().slice(0, 10).replace(/-/g, '')
    const prefix = `PR-${ymd}-`
    const count = await this.prRepo.count({
      where: { company_id: companyId, pr_no: Like(`${prefix}%`) }
    })
    return `${prefix}${String(count + 1).padStart(4, '0')}`
  }

  private async getOwnedPR(companyId: string, id: string): Promise<PurchaseRequestEntity> {
    const pr = await this.prRepo.findOne({
      where: { id, company_id: companyId },
      relations: { items: true }
    })
    if (!pr) throw new BusinessError('Purchase request tidak ditemukan', StatusCode.NotFound)
    return pr
  }

  private assertTransition(pr: PurchaseRequestEntity, target: string) {
    const allowed = PR_STATUS_FLOW[pr.status] ?? []
    if (!allowed.includes(target)) {
      throw new BusinessError(
        `Transisi status tidak valid: ${pr.status} → ${target}. Yang diperbolehkan: ${allowed.join(', ') || '-'}`,
        StatusCode.Conflict
      )
    }
  }

  async create(companyId: string, userId: string, dto: CreatePRDto): Promise<PurchaseRequestEntity> {
    if (!dto.items || dto.items.length === 0) {
      throw new BusinessError('Minimal 1 item part', StatusCode.BadRequest)
    }

    const pr = this.prRepo.create({
      company_id: companyId,
      pr_no: await this.generatePRNo(companyId),
      supplier_id: dto.supplier_id ?? null,
      requested_by: userId,
      status: 'DRAFT',
      notes: dto.notes
    })

    await this.prRepo.manager.transaction(async (manager) => {
      const saved = await manager.save(PurchaseRequestEntity, pr)
      for (const item of dto.items) {
        if (!item.part_no || item.qty <= 0) {
          throw new BusinessError('Setiap item wajib punya part_no & qty > 0', StatusCode.BadRequest)
        }
        await manager.save(manager.create(PurchaseRequestItemEntity, {
          purchase_request_id: saved.id,
          part_id: item.part_id ?? null,
          part_no: item.part_no,
          part_name: item.part_name,
          unit: item.unit ?? 'pcs',
          qty: item.qty,
          unit_price_estimate: item.unit_price_estimate ?? 0,
          notes: item.notes
        }))
      }
    })

    return this.getOwnedPR(companyId, pr.id)
  }

  async findAll(companyId: string, status?: string): Promise<PurchaseRequestEntity[]> {
    const where: Record<string, any> = { company_id: companyId }
    if (status) where.status = status
    return this.prRepo.find({
      where,
      relations: { items: true },
      order: { created_at: 'DESC' }
    })
  }

  async findById(companyId: string, id: string): Promise<PurchaseRequestEntity> {
    return this.getOwnedPR(companyId, id)
  }

  async update(companyId: string, id: string, dto: { supplier_id?: string; notes?: string; items?: PRItemDto[] }): Promise<PurchaseRequestEntity> {
    const pr = await this.getOwnedPR(companyId, id)
    if (pr.status !== 'DRAFT') {
      throw new BusinessError('Hanya PR berstatus DRAFT yang bisa diubah', StatusCode.Conflict)
    }

    await this.prRepo.manager.transaction(async (manager) => {
      await manager.update(PurchaseRequestEntity, id, {
        supplier_id: dto.supplier_id ?? pr.supplier_id,
        notes: dto.notes ?? pr.notes
      })

      if (dto.items) {
        if (dto.items.length === 0) {
          throw new BusinessError('Minimal 1 item part', StatusCode.BadRequest)
        }
        await manager.delete(PurchaseRequestItemEntity, { purchase_request_id: id })
        for (const item of dto.items) {
          if (!item.part_no || item.qty <= 0) {
            throw new BusinessError('Setiap item wajib punya part_no & qty > 0', StatusCode.BadRequest)
          }
          await manager.save(manager.create(PurchaseRequestItemEntity, {
            purchase_request_id: id,
            part_id: item.part_id ?? null,
            part_no: item.part_no,
            part_name: item.part_name,
            unit: item.unit ?? 'pcs',
            qty: item.qty,
            unit_price_estimate: item.unit_price_estimate ?? 0,
            notes: item.notes
          }))
        }
      }
    })

    return this.getOwnedPR(companyId, id)
  }

  async submit(companyId: string, id: string): Promise<PurchaseRequestEntity> {
    const pr = await this.getOwnedPR(companyId, id)
    this.assertTransition(pr, 'SUBMITTED')
    await this.prRepo.update(id, { status: 'SUBMITTED' })
    return this.getOwnedPR(companyId, id)
  }

  async approve(companyId: string, id: string, approverId: string): Promise<PurchaseRequestEntity> {
    const pr = await this.getOwnedPR(companyId, id)
    this.assertTransition(pr, 'APPROVED')
    await this.prRepo.update(id, {
      status: 'APPROVED',
      approved_by: approverId,
      approved_at: new Date()
    })
    return this.getOwnedPR(companyId, id)
  }

  async reject(companyId: string, id: string): Promise<PurchaseRequestEntity> {
    const pr = await this.getOwnedPR(companyId, id)
    this.assertTransition(pr, 'REJECTED')
    await this.prRepo.update(id, { status: 'REJECTED' })
    return this.getOwnedPR(companyId, id)
  }

  async cancel(companyId: string, id: string): Promise<PurchaseRequestEntity> {
    const pr = await this.getOwnedPR(companyId, id)
    this.assertTransition(pr, 'CANCELLED')
    await this.prRepo.update(id, { status: 'CANCELLED' })
    return this.getOwnedPR(companyId, id)
  }

  /** Dipanggil saat PR dikonversi menjadi PO. */
  async markConverted(companyId: string, id: string): Promise<void> {
    const pr = await this.getOwnedPR(companyId, id)
    this.assertTransition(pr, 'CONVERTED')
    await this.prRepo.update(id, { status: 'CONVERTED' })
  }
}