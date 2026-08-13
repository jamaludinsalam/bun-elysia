// src/modules/purchasing/goods-receipt/service/goods-receipt.service.ts
import { Repository, DataSource, Like } from 'typeorm'
import { GoodsReceiptEntity } from '../entities/goods-receipt.entity'
import { GoodsReceiptItemEntity } from '../entities/goods-receipt-item.entity'
import { PurchaseOrderEntity } from '../../purchase-order/entities/purchase-order.entity'
import { PurchaseOrderItemEntity } from '../../purchase-order/entities/purchase-order-item.entity'
import { PurchaseOrderService } from '../../purchase-order/service/purchase-order.service'
import { StockPartService } from '../../../bengkel/stock-part/service/stock-part.service'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export interface GRNItemDto {
  purchase_order_item_id: string
  qty_received: number
}

export interface CreateGRNDto {
  notes?: string
  items: GRNItemDto[]
}

export class GoodsReceiptService {
  private grnRepo: Repository<GoodsReceiptEntity>
  private grnItemRepo: Repository<GoodsReceiptItemEntity>
  private poRepo: Repository<PurchaseOrderEntity>
  private poItemRepo: Repository<PurchaseOrderItemEntity>
  private poService: PurchaseOrderService
  private stockPartService: StockPartService

  constructor(dataSource: DataSource) {
    this.grnRepo = dataSource.getRepository(GoodsReceiptEntity)
    this.grnItemRepo = dataSource.getRepository(GoodsReceiptItemEntity)
    this.poRepo = dataSource.getRepository(PurchaseOrderEntity)
    this.poItemRepo = dataSource.getRepository(PurchaseOrderItemEntity)
    this.poService = new PurchaseOrderService(dataSource)
    this.stockPartService = new StockPartService(dataSource)
  }

  private async generateGRNNo(companyId: string): Promise<string> {
    const date = new Date()
    const ymd = date.toISOString().slice(0, 10).replace(/-/g, '')
    const prefix = `GRN-${ymd}-`
    const count = await this.grnRepo.count({
      where: { company_id: companyId, grn_no: Like(`${prefix}%`) }
    })
    return `${prefix}${String(count + 1).padStart(4, '0')}`
  }

  private async getOwnedGRN(companyId: string, id: string): Promise<GoodsReceiptEntity> {
    const grn = await this.grnRepo.findOne({
      where: { id, company_id: companyId },
      relations: { items: true }
    })
    if (!grn) throw new BusinessError('Goods receipt tidak ditemukan', StatusCode.NotFound)
    return grn
  }

  /**
   * Terima barang: buat GRN + GRN items + auto stock-in ke parts.
   * reference_type='purchase_order' tercatat di stock_movements.
   */
  async create(companyId: string, userId: string, dto: CreateGRNDto): Promise<GoodsReceiptEntity> {
    if (!dto.items || dto.items.length === 0) {
      throw new BusinessError('Minimal 1 item diterima', StatusCode.BadRequest)
    }

    // Ambil PO dari item pertama — semua item harus dari PO yang sama
    const firstItem = await this.poItemRepo.findOne({
      where: { id: dto.items[0].purchase_order_item_id },
      relations: { purchase_order: true }
    })
    if (!firstItem?.purchase_order) {
      throw new BusinessError('Item PO tidak ditemukan', StatusCode.NotFound)
    }

    const po = await this.poRepo.findOne({
      where: { id: firstItem.purchase_order.id, company_id: companyId },
      relations: { items: true }
    })
    if (!po) throw new BusinessError('Purchase order tidak ditemukan', StatusCode.NotFound)

    // Validasi semua item milik PO yang sama & cek sisa terima
    const receivedQtyMap: Record<string, number> = {}
    const grnItemRows: Partial<GoodsReceiptItemEntity>[] = []

    for (const item of dto.items) {
      const poItem = po.items.find((i) => i.id === item.purchase_order_item_id)
      if (!poItem) {
        throw new BusinessError(`Item PO ${item.purchase_order_item_id} tidak ada di PO ini`, StatusCode.BadRequest)
      }
      if (item.qty_received <= 0) {
        throw new BusinessError(`qty_received harus > 0 untuk ${poItem.part_no}`, StatusCode.BadRequest)
      }

      const remaining = (poItem.qty ?? 0) - (poItem.qty_received ?? 0)
      if (item.qty_received > remaining) {
        throw new BusinessError(
          `Kelebihan terima ${poItem.part_no}: sisa ${remaining}, diminta ${item.qty_received}`,
          StatusCode.BadRequest
        )
      }

      if (!poItem.part_id) {
        throw new BusinessError(
          `Part belum terhubung ke stock part (${poItem.part_no}). Set part_id di item PO sebelum GRN.`,
          StatusCode.BadRequest
        )
      }

      receivedQtyMap[poItem.id] = item.qty_received
      grnItemRows.push({
        part_id: poItem.part_id,
        part_no: poItem.part_no,
        part_name: poItem.part_name,
        unit: poItem.unit,
        qty_received: item.qty_received,
        unit_price: Number(poItem.unit_price) || 0
      })
    }

    const grn = this.grnRepo.create({
      company_id: companyId,
      grn_no: await this.generateGRNNo(companyId),
      purchase_order_id: po.id,
      supplier_id: po.supplier_id,
      received_by: userId,
      status: 'RECEIVED',
      notes: dto.notes
    })

    await this.grnRepo.manager.transaction(async (manager) => {
      const saved = await manager.save(GoodsReceiptEntity, grn)
      for (const row of grnItemRows) {
        await manager.save(manager.create(GoodsReceiptItemEntity, {
          ...row,
          goods_receipt_id: saved.id
        }))
      }
    })

    // Auto stock-in (di luar transaction GRN, StockPartService punya transaksinya sendiri)
    for (const item of dto.items) {
      const poItem = po.items.find((i) => i.id === item.purchase_order_item_id)!
      await this.stockPartService.stockIn(poItem.part_id!, companyId, {
        qty: item.qty_received,
        reason: 'purchase_received',
        reference_type: 'purchase_order',
        reference_id: po.id,
        notes: dto.notes ?? `Penerimaan barang PO ${po.po_no}`
      }, userId)
    }

    // Update status PO & qty_received
    await this.poService.markReceived(companyId, po.id, receivedQtyMap)

    return this.getOwnedGRN(companyId, grn.id)
  }

  async findAll(companyId: string): Promise<GoodsReceiptEntity[]> {
    return this.grnRepo.find({
      where: { company_id: companyId },
      relations: { items: true },
      order: { received_at: 'DESC' }
    })
  }

  async findById(companyId: string, id: string): Promise<GoodsReceiptEntity> {
    return this.getOwnedGRN(companyId, id)
  }
}