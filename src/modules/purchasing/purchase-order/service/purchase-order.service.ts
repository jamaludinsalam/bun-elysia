// src/modules/purchasing/purchase-order/service/purchase-order.service.ts
import { Repository, DataSource, Like } from 'typeorm'
import { PurchaseOrderEntity } from '../entities/purchase-order.entity'
import { PurchaseOrderItemEntity } from '../entities/purchase-order-item.entity'
import { PurchaseRequestEntity } from '../../purchase-request/entities/purchase-request.entity'
import { PurchaseRequestService } from '../../purchase-request/service/purchase-request.service'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export interface POItemDto {
  part_id?: string
  part_no: string
  part_name: string
  unit?: string
  qty: number
  unit_price?: number
  notes?: string
}

export interface CreatePODto {
  purchase_request_id?: string
  supplier_id?: string
  order_date?: string
  expected_date?: string
  notes?: string
  items?: POItemDto[]
}

const PO_STATUS_FLOW: Record<string, string[]> = {
  DRAFT: ['SENT', 'CANCELLED'],
  SENT: ['PARTIALLY_RECEIVED', 'RECEIVED', 'CANCELLED'],
  PARTIALLY_RECEIVED: ['RECEIVED', 'CANCELLED'],
  RECEIVED: [],
  CANCELLED: []
}

export class PurchaseOrderService {
  private poRepo: Repository<PurchaseOrderEntity>
  private poItemRepo: Repository<PurchaseOrderItemEntity>
  private prRepo: Repository<PurchaseRequestEntity>
  private prService: PurchaseRequestService

  constructor(dataSource: DataSource) {
    this.poRepo = dataSource.getRepository(PurchaseOrderEntity)
    this.poItemRepo = dataSource.getRepository(PurchaseOrderItemEntity)
    this.prRepo = dataSource.getRepository(PurchaseRequestEntity)
    this.prService = new PurchaseRequestService(dataSource)
  }

  private async generatePONo(companyId: string): Promise<string> {
    const date = new Date()
    const ymd = date.toISOString().slice(0, 10).replace(/-/g, '')
    const prefix = `PO-${ymd}-`
    const count = await this.poRepo.count({
      where: { company_id: companyId, po_no: Like(`${prefix}%`) }
    })
    return `${prefix}${String(count + 1).padStart(4, '0')}`
  }

  private async getOwnedPO(companyId: string, id: string): Promise<PurchaseOrderEntity> {
    const po = await this.poRepo.findOne({
      where: { id, company_id: companyId },
      relations: { items: true }
    })
    if (!po) throw new BusinessError('Purchase order tidak ditemukan', StatusCode.NotFound)
    return po
  }

  private assertTransition(po: PurchaseOrderEntity, target: string) {
    const allowed = PO_STATUS_FLOW[po.status] ?? []
    if (!allowed.includes(target)) {
      throw new BusinessError(
        `Transisi status tidak valid: ${po.status} → ${target}. Yang diperbolehkan: ${allowed.join(', ') || '-'}`,
        StatusCode.Conflict
      )
    }
  }

  async create(companyId: string, userId: string, dto: CreatePODto): Promise<PurchaseOrderEntity> {
    const today = new Date().toISOString().slice(0, 10)

    // Jika dibuat dari PR yang APPROVED, salin item PR
    if (dto.purchase_request_id) {
      const pr = await this.prRepo.findOne({
        where: { id: dto.purchase_request_id, company_id: companyId },
        relations: { items: true }
      })
      if (!pr) throw new BusinessError('Purchase request tidak ditemukan', StatusCode.NotFound)
      if (pr.status !== 'APPROVED') {
        throw new BusinessError('PO hanya bisa dibuat dari PR berstatus APPROVED', StatusCode.Conflict)
      }

      const supplierId = dto.supplier_id ?? pr.supplier_id
      if (!supplierId) throw new BusinessError('Supplier belum dipilih. Isi supplier_id atau atur di PR.', StatusCode.BadRequest)

      const po = this.poRepo.create({
        company_id: companyId,
        po_no: await this.generatePONo(companyId),
        purchase_request_id: pr.id,
        supplier_id: supplierId,
        created_by: userId,
        status: 'DRAFT',
        order_date: dto.order_date ?? today,
        expected_date: dto.expected_date ?? null,
        notes: dto.notes
      })

      await this.poRepo.manager.transaction(async (manager) => {
        const saved = await manager.save(PurchaseOrderEntity, po)
        for (const item of pr.items) {
          await manager.save(manager.create(PurchaseOrderItemEntity, {
            purchase_order_id: saved.id,
            part_id: item.part_id ?? null,
            part_no: item.part_no,
            part_name: item.part_name,
            unit: item.unit,
            qty: item.qty,
            qty_received: 0,
            unit_price: Number(item.unit_price_estimate) || 0,
            notes: item.notes
          }))
        }
      })

      // Tandai PR CONVERTED
      await this.prService.markConverted(companyId, pr.id)

      return this.getOwnedPO(companyId, po.id)
    }

    // Manual (tanpa PR)
    if (!dto.supplier_id) throw new BusinessError('supplier_id wajib untuk PO manual', StatusCode.BadRequest)
    if (!dto.items || dto.items.length === 0) {
      throw new BusinessError('Minimal 1 item part', StatusCode.BadRequest)
    }
    const items = dto.items

    const po = this.poRepo.create({
      company_id: companyId,
      po_no: await this.generatePONo(companyId),
      purchase_request_id: null,
      supplier_id: dto.supplier_id,
      created_by: userId,
      status: 'DRAFT',
      order_date: dto.order_date ?? today,
      expected_date: dto.expected_date ?? null,
      notes: dto.notes
    })

    await this.poRepo.manager.transaction(async (manager) => {
      const saved = await manager.save(PurchaseOrderEntity, po)
      for (const item of items) {
        if (!item.part_no || item.qty <= 0) {
          throw new BusinessError('Setiap item wajib punya part_no & qty > 0', StatusCode.BadRequest)
        }
        await manager.save(manager.create(PurchaseOrderItemEntity, {
          purchase_order_id: saved.id,
          part_id: item.part_id ?? null,
          part_no: item.part_no,
          part_name: item.part_name,
          unit: item.unit ?? 'pcs',
          qty: item.qty,
          qty_received: 0,
          unit_price: item.unit_price ?? 0,
          notes: item.notes
        }))
      }
    })

    return this.getOwnedPO(companyId, po.id)
  }

  async findAll(companyId: string, status?: string): Promise<PurchaseOrderEntity[]> {
    const where: Record<string, any> = { company_id: companyId }
    if (status) where.status = status
    return this.poRepo.find({
      where,
      relations: { items: true },
      order: { created_at: 'DESC' }
    })
  }

  async findById(companyId: string, id: string): Promise<PurchaseOrderEntity> {
    return this.getOwnedPO(companyId, id)
  }

  async send(companyId: string, id: string): Promise<PurchaseOrderEntity> {
    const po = await this.getOwnedPO(companyId, id)
    this.assertTransition(po, 'SENT')
    await this.poRepo.update(id, { status: 'SENT' })
    return this.getOwnedPO(companyId, id)
  }

  async cancel(companyId: string, id: string): Promise<PurchaseOrderEntity> {
    const po = await this.getOwnedPO(companyId, id)
    this.assertTransition(po, 'CANCELLED')
    await this.poRepo.update(id, { status: 'CANCELLED' })
    return this.getOwnedPO(companyId, id)
  }

  /** Dipanggil GRN setelah barang diterima: update qty_received & status. */
  async markReceived(companyId: string, id: string, receivedQty: Record<string, number>): Promise<void> {
    const po = await this.getOwnedPO(companyId, id)
    if (!['SENT', 'PARTIALLY_RECEIVED'].includes(po.status)) {
      throw new BusinessError(`PO harus berstatus SENT/PARTIALLY_RECEIVED untuk menerima barang (sekarang ${po.status})`, StatusCode.Conflict)
    }

    await this.poRepo.manager.transaction(async (manager) => {
      let allReceived = true
      for (const item of po.items) {
        const inc = receivedQty[item.id] ?? 0
        if (inc > 0) {
          const newReceived = (item.qty_received ?? 0) + inc
          if (newReceived > item.qty) {
            throw new BusinessError(
              `Kelebihan terima untuk ${item.part_no}: max ${item.qty}, total terima ${newReceived}`,
              StatusCode.BadRequest
            )
          }
          await manager.update(PurchaseOrderItemEntity, item.id, { qty_received: newReceived })
        }
        if ((item.qty_received ?? 0) + (receivedQty[item.id] ?? 0) < item.qty) {
          allReceived = false
        }
      }

      await manager.update(PurchaseOrderEntity, id, { status: allReceived ? 'RECEIVED' : 'PARTIALLY_RECEIVED' })
    })
  }
}