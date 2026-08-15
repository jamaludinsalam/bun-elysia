// src/modules/bengkel/service-order/service/service-order.service.ts
import { Repository, DataSource, Like, DeepPartial, In } from 'typeorm'
import { ServiceOrderEntity } from '../entities/service-order.entity'
import { ServiceOrderItemEntity } from '../entities/service-order-item.entity'
import { ChecklistItemEntity } from '../entities/checklist-item.entity'
import { ChecklistTemplateEntity } from '../../checklist-template/entities/checklist-template.entity'
import { ChecklistTemplateItemEntity } from '../../checklist-template/entities/checklist-template-item.entity'
import { FileUploadEntity } from '../../../file-upload/entities/file-upload.entity'
import { CustomerEntity } from '../../customer/entities/customer.entity'
import { VehicleEntity } from '../../vehicle/entities/vehicle.entity'
import { PartEntity } from '../../stock-part/entities/part.entity'
import { StockMovementEntity } from '../../stock-part/entities/stock-movement.entity'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

// Status yang masih boleh diedit item/checklist-nya (belum mulai dikerjakan)
const EDITABLE_STATUSES = ['DRAFT', 'CHECKLIST', 'ESTIMATED', 'APPROVED']

export interface CreateServiceOrderDto {
  company_id: string
  vehicle_id: string
  customer_id: string
  sa_employee_id?: string
  mechanic_id?: string
  complaint?: string
  notes?: string
}

export interface UpdateServiceOrderDto {
  vehicle_id?: string
  customer_id?: string
  sa_employee_id?: string
  mechanic_id?: string
  complaint?: string
  notes?: string
}

export interface CreateChecklistItemDto {
  label: string
  result: 'OK' | 'NOT_OK' | 'NA'
  notes?: string
}

export interface CreateServiceOrderItemDto {
  item_type: 'service' | 'part'
  description: string
  qty?: number
  unit_price?: number
  standard_minutes?: number
  part_id?: string | any
  notes?: string
}

export interface UpdateServiceOrderItemDto {
  description?: string
  qty?: number
  unit_price?: number
  standard_minutes?: number
  part_id?: string
  notes?: string
}

export class ServiceOrderService {
  private orderRepo: Repository<ServiceOrderEntity>
  private itemRepo: Repository<ServiceOrderItemEntity>
  private checklistRepo: Repository<ChecklistItemEntity>
  private templateRepo: Repository<ChecklistTemplateEntity>
  private templateItemRepo: Repository<ChecklistTemplateItemEntity>
  private fileRepo: Repository<FileUploadEntity>
  private customerRepo: Repository<CustomerEntity>
  private vehicleRepo: Repository<VehicleEntity>
  private partRepo: Repository<PartEntity>
  private movementRepo: Repository<StockMovementEntity>

  constructor(dataSource: DataSource) {
    this.orderRepo = dataSource.getRepository(ServiceOrderEntity)
    this.itemRepo = dataSource.getRepository(ServiceOrderItemEntity)
    this.checklistRepo = dataSource.getRepository(ChecklistItemEntity)
    this.templateRepo = dataSource.getRepository(ChecklistTemplateEntity)
    this.templateItemRepo = dataSource.getRepository(ChecklistTemplateItemEntity)
    this.fileRepo = dataSource.getRepository(FileUploadEntity)
    this.customerRepo = dataSource.getRepository(CustomerEntity)
    this.vehicleRepo = dataSource.getRepository(VehicleEntity)
    this.partRepo = dataSource.getRepository(PartEntity)
    this.movementRepo = dataSource.getRepository(StockMovementEntity)
  }

  private async getOrder(companyId: string, id: string): Promise<ServiceOrderEntity | null> {
    return this.orderRepo.findOne({ where: { id, company_id: companyId } })
  }

  // ─── Read ───
  async findAll(companyId: string, status?: string): Promise<ServiceOrderEntity[]> {
    const where: any = { company_id: companyId }
    if (status) where.order_status = status

    const orders = await this.orderRepo.find({
      where,
      relations: {
        vehicle: true,
        customer: true,
        sa_employee: true,
        mechanic: true
      },
      order: { created_at: 'DESC' }
    })
    orders.forEach((o) => (o.estimated_total = Number(o.estimated_total)))
    return orders
  }

  async findById(companyId: string, id: string): Promise<ServiceOrderEntity | null> {
    const order = await this.orderRepo.findOne({
      where: { id, company_id: companyId },
      relations: {
        vehicle: { customer: true },
        customer: true,
        sa_employee: true,
        mechanic: true,
        items: true,
        checklist_items: true
      }
    })
    if (order) order.estimated_total = Number(order.estimated_total)

    // Sertakan presigned URL foto evidence tiap checklist item (opsional).
    if (order && order.checklist_items?.length) {
      const itemIds = order.checklist_items.map((c) => c.id)
      const photos = await this.getChecklistPhotos(itemIds, (objectKey, bucket) =>
        this.presignGetUrl(objectKey, bucket)
      )
      ;(order as any).checklist_items.forEach((item: any) => {
        item.photos = photos[item.id] ?? []
      })
    }

    return order
  }

  // Presigned GET URL — helper kecil untuk foto checklist.
  // Verifikasi object masih ada di MinIO; kalau sudah terhapus, lempar error agar
  // getChecklistPhotos otomatis skip file tersebut (photos[] hanya berisi yang valid).
  private async presignGetUrl(objectKey: string, bucket: string): Promise<string> {
    const { minioClient } = await import('../../../../infrastructure/storage/minio')
    const { environment } = await import('../../../../config/environtment.constant')
    await minioClient.statObject(bucket, objectKey)
    return minioClient.presignedGetObject(bucket, objectKey, environment.storage.minio.presignedGetExpires)
  }

  // ─── Create (Intake) ───
  async create(dto: CreateServiceOrderDto): Promise<ServiceOrderEntity> {
    const vehicle = await this.vehicleRepo.findOne({
      where: { id: dto.vehicle_id, company_id: dto.company_id }
    })
    if (!vehicle) {
      throw new BusinessError('Kendaraan tidak ditemukan atau bukan milik company ini', StatusCode.NotFound)
    }

    const customer = await this.customerRepo.findOne({
      where: { id: dto.customer_id, company_id: dto.company_id }
    })
    if (!customer) {
      throw new BusinessError('Customer tidak ditemukan atau bukan milik company ini', StatusCode.NotFound)
    }

    const data: DeepPartial<ServiceOrderEntity> = {
      company_id: dto.company_id,
      order_no: await this.generateOrderNo(dto.company_id),
      vehicle_id: dto.vehicle_id,
      customer_id: dto.customer_id,
      sa_employee_id: dto.sa_employee_id,
      mechanic_id: dto.mechanic_id,
      complaint: dto.complaint,
      notes: dto.notes,
      order_status: 'DRAFT',
      payment_status: 'UNPAID',
      estimated_total: 0,
      total_standard_minutes: 0
    }

    const order = this.orderRepo.create(data)
    const saved = await this.orderRepo.save(order)

    // Auto-load template checklist default company (jika ada) → SO langsung punya
    // standar baku yang harus diisi. Status naik DRAFT → CHECKLIST.
    const defaultTemplate = await this.templateRepo.findOne({
      where: { company_id: dto.company_id, is_default: true, is_active: true }
    })
    if (defaultTemplate) {
      await this.loadTemplateToOrder(dto.company_id, saved.id, defaultTemplate.id)
    } else {
      await this.orderRepo.update(saved.id, { order_status: 'CHECKLIST' })
    }

    const result = await this.findById(dto.company_id, saved.id)
    if (!result) {
      throw new BusinessError('Gagal memuat order setelah disimpan', StatusCode.InternalServerError)
    }
    return result
  }

  // ─── Update (hanya DRAFT) ───
  async update(companyId: string, id: string, dto: UpdateServiceOrderDto): Promise<ServiceOrderEntity | null> {
    const order = await this.getOrder(companyId, id)
    if (!order) return null

    if (order.order_status !== 'DRAFT') {
      throw new BusinessError('Order hanya bisa diubah saat status DRAFT', StatusCode.BadRequest)
    }

    await this.orderRepo.update(id, dto)
    return this.findById(companyId, id)
  }

  // ─── Checklist ───
  async addChecklist(
    companyId: string,
    orderId: string,
    items: CreateChecklistItemDto[],
    checkedBy?: string
  ): Promise<ChecklistItemEntity[]> {
    const order = await this.getOrder(companyId, orderId)
    if (!order) throw new BusinessError('Order tidak ditemukan', StatusCode.NotFound)
    if (!EDITABLE_STATUSES.includes(order.order_status)) {
      throw new BusinessError('Checklist tidak bisa diubah pada status saat ini', StatusCode.BadRequest)
    }

    const entities = items.map((i) =>
      this.checklistRepo.create({
        company_id: companyId,
        service_order_id: orderId,
        label: i.label,
        result: i.result,
        notes: i.notes,
        checked_by: checkedBy
      })
    )

    const saved = await this.checklistRepo.save(entities)

    if (order.order_status === 'DRAFT') {
      await this.orderRepo.update(orderId, { order_status: 'CHECKLIST' })
    }

    return saved
  }

  // Muat item standar dari template ke SO. Menambah (bukan replace) — item manual tetap.
  async loadTemplateToOrder(companyId: string, orderId: string, templateId: string): Promise<ChecklistItemEntity[]> {
    const order = await this.getOrder(companyId, orderId)
    if (!order) throw new BusinessError('Order tidak ditemukan', StatusCode.NotFound)
    if (!EDITABLE_STATUSES.includes(order.order_status)) {
      throw new BusinessError('Checklist tidak bisa diubah pada status saat ini', StatusCode.BadRequest)
    }

    const template = await this.templateRepo.findOne({
      where: { id: templateId, company_id: companyId, is_active: true }
    })
    if (!template) throw new BusinessError('Template checklist tidak ditemukan', StatusCode.NotFound)

    const items = await this.templateItemRepo.find({
      where: { template_id: templateId, is_active: true },
      order: { sort_order: 'ASC', created_at: 'ASC' }
    })
    if (items.length === 0) throw new BusinessError('Template belum memiliki item', StatusCode.BadRequest)

    const entities = items.map((i) =>
      this.checklistRepo.create({
        company_id: companyId,
        service_order_id: orderId,
        label: i.label,
        result: 'OK',
        template_item_id: i.id
      })
    )

    const saved = await this.checklistRepo.save(entities)

    if (order.order_status === 'DRAFT') {
      await this.orderRepo.update(orderId, { order_status: 'CHECKLIST' })
    }

    return saved
  }

  // Daftar template yang tersedia untuk company (untuk UI "ganti template")
  async listTemplates(companyId: string): Promise<ChecklistTemplateEntity[]> {
    return this.templateRepo.find({
      where: { company_id: companyId, is_active: true },
      order: { name: 'ASC' }
    })
  }

  // List foto evidence sebuah checklist item (uploadable_type = 'checklist_photo')
  async listItemPhotos(checklistItemId: string, companyId: string): Promise<FileUploadEntity[]> {
    const files = await this.fileRepo.find({
      where: { uploadable_type: 'checklist_photo', uploadable_id: checklistItemId, status: 'active' },
      order: { created_at: 'ASC' }
    })
    return files
  }

  // Ambil presigned GET URL untuk semua foto aktif milik checklist items
  async getChecklistPhotos(
    checklistItemIds: string[],
    getPresigned: (objectKey: string, bucket: string) => Promise<string>
  ): Promise<Record<string, { id: string; url: string }[]>> {
    const result: Record<string, { id: string; url: string }[]> = {}
    if (checklistItemIds.length === 0) return result

    const files = await this.fileRepo.find({
      where: {
        uploadable_type: 'checklist_photo',
        uploadable_id: In(checklistItemIds),
        status: 'active'
      },
      order: { created_at: 'ASC' }
    })

    for (const f of files) {
      try {
        const url = await getPresigned(f.object_key, f.bucket)
        if (!result[f.uploadable_id]) result[f.uploadable_id] = []
        result[f.uploadable_id].push({ id: f.id, url })
      } catch {
        // skip file yang gagal generate URL (mungkin object sudah terhapus)
      }
    }

    return result
  }

  // Update hasil/snapshot item checklist (mekanik mengisi hasil pemeriksaan)
  async updateChecklistItem(
    companyId: string,
    orderId: string,
    itemId: string,
    dto: { result?: string; notes?: string },
    checkedBy?: string
  ): Promise<ChecklistItemEntity | null> {
    const order = await this.getOrder(companyId, orderId)
    if (!order) throw new BusinessError('Order tidak ditemukan', StatusCode.NotFound)
    if (!EDITABLE_STATUSES.includes(order.order_status)) {
      throw new BusinessError('Checklist tidak bisa diubah pada status saat ini', StatusCode.BadRequest)
    }

    const item = await this.checklistRepo.findOne({
      where: { id: itemId, service_order_id: orderId, company_id: companyId }
    })
    if (!item) return null

    const changes: Partial<ChecklistItemEntity> = {}
    if (dto.result !== undefined) changes.result = dto.result
    if (dto.notes !== undefined) changes.notes = dto.notes
    if (checkedBy) changes.checked_by = checkedBy

    await this.checklistRepo.update(itemId, changes)
    return this.checklistRepo.findOne({ where: { id: itemId } })
  }

  // ─── Items ───
  async addItem(companyId: string, orderId: string, dto: CreateServiceOrderItemDto): Promise<ServiceOrderItemEntity> {
    const order = await this.getOrder(companyId, orderId)
    if (!order) throw new BusinessError('Order tidak ditemukan', StatusCode.NotFound)
    if (!EDITABLE_STATUSES.includes(order.order_status)) {
      throw new BusinessError('Item tidak bisa ditambah setelah order dikerjakan', StatusCode.BadRequest)
    }

    const qty = dto.qty ?? 1
    const data: DeepPartial<ServiceOrderItemEntity> = {
      company_id: companyId,
      service_order_id: orderId,
      item_type: dto.item_type,
      description: dto.description,
      qty,
      unit_price: dto.unit_price ?? 0,
      subtotal: qty * Number(dto.unit_price ?? 0),
      standard_minutes: dto.standard_minutes,
      part_id: dto.part_id ,
      notes: dto.notes
    }

    // Integrasi stok: kurangi stok part saat item part ditambahkan (saat order masih editable,
    // stok dikembalikan jika item dihapus/order dibatalkan).
    if (dto.item_type === 'part' && dto.part_id) {
      await this.deductStock(companyId, orderId, dto.part_id, qty)
    }

    const item = this.itemRepo.create(data)
    const saved = await this.itemRepo.save(item)
    await this.recomputeTotals(orderId)
    return saved
  }

  async updateItem(
    companyId: string,
    orderId: string,
    itemId: string,
    dto: UpdateServiceOrderItemDto
  ): Promise<ServiceOrderItemEntity | null> {
    const order = await this.getOrder(companyId, orderId)
    if (!order) throw new BusinessError('Order tidak ditemukan', StatusCode.NotFound)
    if (!EDITABLE_STATUSES.includes(order.order_status)) {
      throw new BusinessError('Item tidak bisa diubah setelah order dikerjakan', StatusCode.BadRequest)
    }

    const item = await this.itemRepo.findOne({ where: { id: itemId, service_order_id: orderId, company_id: companyId } })
    if (!item) return null

    // Integrasi stok: sesuaikan mutasi stok jika part/qty berubah (dalam transaksi)
    await this.partRepo.manager.transaction(async (manager) => {
      const changes: any = { ...dto }
      let newPartId = dto.part_id !== undefined ? dto.part_id : item.part_id
      let newQty = dto.qty !== undefined ? dto.qty : item.qty

      // part berubah: kembalikan stok part lama, kurangi stok part baru
      if (item.item_type === 'part') {
        if (item.part_id && newPartId && item.part_id !== newPartId) {
          await this.restoreStockTx(manager, companyId, orderId, item.part_id, item.qty)
          await this.deductStockTx(manager, companyId, orderId, newPartId, newQty)
        } else if (item.part_id && !newPartId) {
          // part dihapus dari item — kembalikan stok
          await this.restoreStockTx(manager, companyId, orderId, item.part_id, item.qty)
        } else if (!item.part_id && newPartId) {
          await this.deductStockTx(manager, companyId, orderId, newPartId, newQty)
        } else if (item.part_id && newPartId === item.part_id && newQty !== item.qty) {
          const diff = newQty - item.qty
          if (diff > 0) {
            await this.deductStockTx(manager, companyId, orderId, item.part_id, diff)
          } else {
            await this.restoreStockTx(manager, companyId, orderId, item.part_id, Math.abs(diff))
          }
        }
      }

      await manager.update(ServiceOrderItemEntity, itemId, changes)

      const updated = await manager.findOne(ServiceOrderItemEntity, { where: { id: itemId } })
      if (updated) {
        const subtotal = Number(updated.qty ?? 1) * Number(updated.unit_price ?? 0)
        await manager.update(ServiceOrderItemEntity, itemId, { subtotal })
      }
    })

    await this.recomputeTotals(orderId)
    return this.itemRepo.findOne({ where: { id: itemId } })
  }

  async removeItem(companyId: string, orderId: string, itemId: string): Promise<boolean> {
    const order = await this.getOrder(companyId, orderId)
    if (!order) throw new BusinessError('Order tidak ditemukan', StatusCode.NotFound)
    if (!EDITABLE_STATUSES.includes(order.order_status)) {
      throw new BusinessError('Item tidak bisa dihapus setelah order dikerjakan', StatusCode.BadRequest)
    }

    const item = await this.itemRepo.findOne({ where: { id: itemId, service_order_id: orderId, company_id: companyId } })
    if (!item) return false

    // Integrasi stok: kembalikan stok part yang dikurangi
    if (item.item_type === 'part' && item.part_id) {
      await this.restoreStock(companyId, orderId, item.part_id, item.qty)
    }

    await this.itemRepo.delete(itemId)
    await this.recomputeTotals(orderId)
    return true
  }

  // ─── Transisi Status ───
  async submitEstimate(companyId: string, orderId: string): Promise<ServiceOrderEntity | null> {
    const order = await this.getOrder(companyId, orderId)
    if (!order) return null

    if (!['DRAFT', 'CHECKLIST'].includes(order.order_status)) {
      throw new BusinessError('Order harus berstatus DRAFT/CHECKLIST untuk submit estimasi', StatusCode.BadRequest)
    }

    await this.orderRepo.update(orderId, { order_status: 'ESTIMATED' })
    return this.findById(companyId, orderId)
  }

  async approveEstimate(companyId: string, orderId: string, approvedBy?: string): Promise<ServiceOrderEntity | null> {
    const order = await this.getOrder(companyId, orderId)
    if (!order) return null

    if (order.order_status !== 'ESTIMATED') {
      throw new BusinessError('Order harus berstatus ESTIMATED untuk di-approve', StatusCode.BadRequest)
    }

    // Self-approval diperbolehkan (audit trail), jika approver = SA pembuat order
    const isSelfApproved = !approvedBy || !order.sa_employee_id || approvedBy === order.sa_employee_id

    await this.orderRepo.update(orderId, {
      order_status: 'APPROVED',
      is_self_approved: isSelfApproved,
      approved_by: approvedBy,
      approved_at: new Date()
    })
    return this.findById(companyId, orderId)
  }

  async customerApprove(companyId: string, orderId: string): Promise<ServiceOrderEntity | null> {
    const order = await this.getOrder(companyId, orderId)
    if (!order) return null

    if (order.order_status !== 'APPROVED') {
      throw new BusinessError('Order harus APPROVED sebelum konfirmasi customer', StatusCode.BadRequest)
    }

    await this.orderRepo.update(orderId, {
      order_status: 'IN_PROGRESS',
      customer_approved_at: new Date()
    })
    return this.findById(companyId, orderId)
  }

  // ─── Eksekusi Work Order (Mekanik) ───
  async startWork(companyId: string, orderId: string, mechanicId?: string): Promise<ServiceOrderEntity | null> {
    const order = await this.getOrder(companyId, orderId)
    if (!order) return null

    if (order.order_status !== 'IN_PROGRESS') {
      throw new BusinessError('Order harus berstatus IN_PROGRESS sebelum mulai pengerjaan', StatusCode.BadRequest)
    }
    if (order.clock_in_at) {
      throw new BusinessError('Pengerjaan sudah dimulai sebelumnya', StatusCode.BadRequest)
    }

    await this.orderRepo.update(orderId, {
      clock_in_at: new Date(),
      ...(mechanicId && !order.mechanic_id ? { mechanic_id: mechanicId } : {})
    })
    return this.findById(companyId, orderId)
  }

  async completeWork(companyId: string, orderId: string): Promise<ServiceOrderEntity | null> {
    const order = await this.getOrder(companyId, orderId)
    if (!order) return null

    if (order.order_status !== 'IN_PROGRESS') {
      throw new BusinessError('Order harus berstatus IN_PROGRESS untuk diselesaikan', StatusCode.BadRequest)
    }
    if (!order.clock_in_at) {
      throw new BusinessError('Pengerjaan belum dimulai. Lakukan start-work terlebih dahulu', StatusCode.BadRequest)
    }

    const clockOutAt = new Date()
    const clockInMs = new Date(order.clock_in_at).getTime()
    const actualMinutes = Math.max(1, Math.round((clockOutAt.getTime() - clockInMs) / 60000))

    const standard = Number(order.total_standard_minutes || 0)
    const efficiency = standard > 0 && actualMinutes > 0 ? Number((standard / actualMinutes).toFixed(2)) : 0

    await this.orderRepo.update(orderId, {
      order_status: 'DONE',
      clock_out_at: clockOutAt,
      actual_minutes: actualMinutes,
      efficiency,
      completed_at: clockOutAt
    })
    return this.findById(companyId, orderId)
  }

  // ─── Closing (Administrasi SA) ───
  async closeOrder(companyId: string, orderId: string): Promise<ServiceOrderEntity | null> {
    const order = await this.getOrder(companyId, orderId)
    if (!order) return null

    if (order.order_status !== 'DONE') {
      throw new BusinessError('Order harus berstatus DONE untuk di-close', StatusCode.BadRequest)
    }

    await this.orderRepo.update(orderId, {
      order_status: 'CLOSED',
      closed_at: new Date()
    })
    return this.findById(companyId, orderId)
  }

  // ─── Payment Flow (SA terima → Finance rekonsiliasi) ───
  async receivePayment(
    companyId: string,
    orderId: string,
    dto: { amount: number; method: string; reference?: string }
  ): Promise<ServiceOrderEntity | null> {
    const order = await this.getOrder(companyId, orderId)
    if (!order) return null

    if (!['DONE', 'CLOSED'].includes(order.order_status)) {
      throw new BusinessError('Pembayaran hanya bisa diterima setelah pekerjaan selesai (DONE/CLOSED)', StatusCode.BadRequest)
    }
    if (order.payment_status === 'RECONCILED') {
      throw new BusinessError('Order sudah direkonsiliasi, tidak bisa menerima pembayaran lagi', StatusCode.BadRequest)
    }
    if (order.payment_status === 'PENDING_RECONCILIATION') {
      throw new BusinessError('Order sedang menunggu rekonsiliasi finance', StatusCode.BadRequest)
    }
    if (order.payment_status === 'PAID') {
      throw new BusinessError('Order sudah lunas', StatusCode.BadRequest)
    }
    if (!dto.amount || dto.amount <= 0) {
      throw new BusinessError('Nominal pembayaran harus lebih dari 0', StatusCode.BadRequest)
    }

    const total = Number(order.estimated_total || 0)
    const paid = Number(order.paid_amount || 0) + dto.amount
    const isPaid = paid >= total && total > 0

    await this.orderRepo.update(orderId, {
      paid_amount: isPaid ? total : paid,
      payment_method: dto.method,
      payment_reference: dto.reference,
      payment_received_at: new Date(),
      payment_status: isPaid ? 'PAID' : 'PARTIAL'
    })
    return this.findById(companyId, orderId)
  }

  // SA menyerahkan setoran harian ke Finance
  async handoverToFinance(companyId: string, orderId: string): Promise<ServiceOrderEntity | null> {
    const order = await this.getOrder(companyId, orderId)
    if (!order) return null

    if (order.payment_status === 'UNPAID') {
      throw new BusinessError('Belum ada pembayaran yang bisa diserahkan', StatusCode.BadRequest)
    }
    if (order.payment_status === 'PENDING_RECONCILIATION') {
      throw new BusinessError('Order sudah diserahkan & menunggu rekonsiliasi', StatusCode.BadRequest)
    }
    if (order.payment_status === 'RECONCILED') {
      throw new BusinessError('Order sudah direkonsiliasi', StatusCode.BadRequest)
    }

    await this.orderRepo.update(orderId, {
      payment_status: 'PENDING_RECONCILIATION',
      handover_at: new Date()
    })
    return this.findById(companyId, orderId)
  }

  // Finance mencocokkan sistem vs fisik, lalu mengunci status
  async reconcile(companyId: string, orderId: string, reconciledBy?: string): Promise<ServiceOrderEntity | null> {
    const order = await this.getOrder(companyId, orderId)
    if (!order) return null

    if (order.payment_status !== 'PENDING_RECONCILIATION') {
      throw new BusinessError('Order harus berstatus PENDING_RECONCILIATION untuk direkonsiliasi', StatusCode.BadRequest)
    }

    await this.orderRepo.update(orderId, {
      payment_status: 'RECONCILED',
      reconciled_by: reconciledBy,
      reconciled_at: new Date()
    })
    return this.findById(companyId, orderId)
  }

  async cancel(companyId: string, orderId: string, reason: string): Promise<ServiceOrderEntity | null> {
    const order = await this.getOrder(companyId, orderId)
    if (!order) return null

    if (['DONE', 'CLOSED', 'CANCELLED'].includes(order.order_status)) {
      throw new BusinessError('Order tidak bisa dibatalkan pada status saat ini', StatusCode.BadRequest)
    }

    // Integrasi stok: kembalikan stok part yang sudah dikurangi (belum dikerjakan)
    const items = await this.itemRepo.find({
      where: { service_order_id: orderId, company_id: companyId, item_type: 'part' }
    })
    for (const item of items) {
      if (item.part_id) {
        await this.restoreStock(companyId, orderId, item.part_id, item.qty)
        await this.itemRepo.update(item.id, { part_id: null })
      }
    }

    await this.orderRepo.update(orderId, {
      order_status: 'CANCELLED',
      cancel_reason: reason
    })
    return this.findById(companyId, orderId)
  }

  // ─── Helper ───
  private async generateOrderNo(companyId: string): Promise<string> {
    const date = new Date()
    const ymd = date.toISOString().slice(0, 10).replace(/-/g, '')
    const prefix = `SO-${ymd}-`

    const count = await this.orderRepo.count({
      where: { company_id: companyId, order_no: Like(`${prefix}%`) }
    })

    return `${prefix}${String(count + 1).padStart(4, '0')}`
  }

  private async recomputeTotals(orderId: string): Promise<void> {
    const items = await this.itemRepo.find({ where: { service_order_id: orderId } })

    const total = items.reduce((sum, i) => sum + Number(i.subtotal), 0)
    const standard = items.reduce((sum, i) => sum + (i.standard_minutes || 0), 0)

    await this.orderRepo.update(orderId, {
      estimated_total: total,
      total_standard_minutes: standard
    })
  }

  // ─── Integrasi Stok (stock_movements OUT saat part dipakai) ───

  private async deductStock(companyId: string, orderId: string, partId: string, qty: number): Promise<void> {
    await this.partRepo.manager.transaction((manager) =>
      this.deductStockTx(manager, companyId, orderId, partId, qty)
    )
  }

  private async deductStockTx(manager: any, companyId: string, orderId: string, partId: string, qty: number): Promise<void> {
    const part = await manager.findOne(PartEntity, { where: { id: partId, company_id: companyId } })
    if (!part) throw new BusinessError('Part tidak ditemukan atau bukan milik company ini', StatusCode.NotFound)

    if (Number(part.stock_qty) < qty) {
      throw new BusinessError(
        `Stok part "${part.name}" tidak cukup. Tersedia ${part.stock_qty} ${part.unit}, dibutuhkan ${qty}`,
        StatusCode.BadRequest
      )
    }

    const beforeQty = Number(part.stock_qty)
    const afterQty = beforeQty - qty
    await manager.update(PartEntity, part.id, { stock_qty: afterQty })
    await manager.save(manager.create(StockMovementEntity, {
      company_id: companyId,
      part_id: part.id,
      movement_type: 'OUT',
      qty,
      before_qty: beforeQty,
      after_qty: afterQty,
      reason: 'service_order_used',
      reference_type: 'service_order',
      reference_id: orderId,
      notes: `Dipakai untuk service order ${orderId}`
    }))
  }

  private async restoreStock(companyId: string, orderId: string, partId: string, qty: number): Promise<void> {
    await this.partRepo.manager.transaction((manager) =>
      this.restoreStockTx(manager, companyId, orderId, partId, qty)
    )
  }

  private async restoreStockTx(manager: any, companyId: string, orderId: string, partId: string, qty: number): Promise<void> {
    const part = await manager.findOne(PartEntity, { where: { id: partId, company_id: companyId } })
    if (!part) return

    const beforeQty = Number(part.stock_qty)
    const afterQty = beforeQty + qty
    await manager.update(PartEntity, part.id, { stock_qty: afterQty })
    await manager.save(manager.create(StockMovementEntity, {
      company_id: companyId,
      part_id: part.id,
      movement_type: 'IN',
      qty,
      before_qty: beforeQty,
      after_qty: afterQty,
      reason: 'return',
      reference_type: 'service_order',
      reference_id: orderId,
      notes: `Pengembalian stok dari service order ${orderId}`
    }))
  }
}