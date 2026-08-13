// src/modules/bengkel/invoice-customer/service/invoice-customer.service.ts
import { Repository, DataSource, Like } from 'typeorm'
import { InvoiceCustomerEntity } from '../entities/invoice-customer.entity'
import { ServiceOrderEntity } from '../../service-order/entities/service-order.entity'
import { ServiceOrderItemEntity } from '../../service-order/entities/service-order-item.entity'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export interface CreateInvoiceDto {
  company_id: string
  service_order_id: string
  discount?: number
  tax_percent?: number
  notes?: string
  created_by?: string
}

export class InvoiceCustomerService {
  private invoiceRepo: Repository<InvoiceCustomerEntity>
  private orderRepo: Repository<ServiceOrderEntity>
  private itemRepo: Repository<ServiceOrderItemEntity>

  constructor(dataSource: DataSource) {
    this.invoiceRepo = dataSource.getRepository(InvoiceCustomerEntity)
    this.orderRepo = dataSource.getRepository(ServiceOrderEntity)
    this.itemRepo = dataSource.getRepository(ServiceOrderItemEntity)
  }

  private async getOwnedInvoice(companyId: string, id: string): Promise<InvoiceCustomerEntity> {
    const invoice = await this.invoiceRepo.findOne({
      where: { id, company_id: companyId },
      relations: { service_order: true, customer: true, vehicle: true }
    })
    if (!invoice) throw new BusinessError('Invoice tidak ditemukan', StatusCode.NotFound)
    this.normalizeNumeric(invoice)
    return invoice
  }

  private normalizeNumeric(invoice: InvoiceCustomerEntity): void {
    invoice.subtotal = Number(invoice.subtotal)
    invoice.discount = Number(invoice.discount)
    invoice.tax_percent = Number(invoice.tax_percent)
    invoice.tax_amount = Number(invoice.tax_amount)
    invoice.total = Number(invoice.total)
  }

  // Invoice dibuat dari order yang sudah CLOSED (pekerjaan selesai & ditutup admin)
  async create(companyId: string, dto: CreateInvoiceDto): Promise<InvoiceCustomerEntity> {
    const order = await this.orderRepo.findOne({
      where: { id: dto.service_order_id, company_id: companyId },
      relations: { customer: true, vehicle: true }
    })
    if (!order) throw new BusinessError('Service order tidak ditemukan', StatusCode.NotFound)

    if (order.order_status !== 'CLOSED') {
      throw new BusinessError('Invoice hanya bisa dibuat untuk order berstatus CLOSED', StatusCode.BadRequest)
    }

    const existing = await this.invoiceRepo.findOne({
      where: { service_order_id: order.id, status: 'ISSUED' }
    })
    if (existing) throw new BusinessError('Order ini sudah punya invoice yang diterbitkan', StatusCode.BadRequest)

    const subtotal = Number(order.estimated_total || 0)
    const discount = dto.discount ?? 0
    const taxPercent = dto.tax_percent ?? 0
    const taxAmount = Number(((subtotal - discount) * (taxPercent / 100)).toFixed(2))
    const total = Number(((subtotal - discount) + taxAmount).toFixed(2))

    const invoice = this.invoiceRepo.create({
      company_id: companyId,
      invoice_no: await this.generateInvoiceNo(companyId),
      service_order_id: order.id,
      customer_id: order.customer_id,
      vehicle_id: order.vehicle_id,
      subtotal,
      discount,
      tax_percent: taxPercent,
      tax_amount: taxAmount,
      total,
      payment_status: order.payment_status,
      status: 'ISSUED',
      issued_at: new Date(),
      notes: dto.notes,
      created_by: dto.created_by
    })

    const saved = await this.invoiceRepo.save(invoice)
    return this.getOwnedInvoice(companyId, saved.id)
  }

  async findAll(companyId: string, status?: string): Promise<InvoiceCustomerEntity[]> {
    const where: any = { company_id: companyId }
    if (status) where.status = status

    const invoices = await this.invoiceRepo.find({
      where,
      relations: { customer: true, vehicle: true },
      order: { created_at: 'DESC' }
    })
    invoices.forEach((i) => this.normalizeNumeric(i))
    return invoices
  }

  async findById(companyId: string, id: string): Promise<InvoiceCustomerEntity | null> {
    const invoice = await this.invoiceRepo.findOne({
      where: { id, company_id: companyId },
      relations: { service_order: { items: true }, customer: true, vehicle: true }
    })
    if (!invoice) return null
    this.normalizeNumeric(invoice)
    return invoice
  }

  // Batalkan invoice (soft). Invoice yang sudah lunas tidak bisa dibatalkan.
  async cancel(companyId: string, id: string): Promise<InvoiceCustomerEntity | null> {
    const invoice = await this.getOwnedInvoice(companyId, id)
    if (invoice.payment_status !== 'UNPAID') {
      throw new BusinessError('Invoice sudah ada pembayaran, tidak bisa dibatalkan', StatusCode.BadRequest)
    }
    if (invoice.status === 'CANCELLED') {
      throw new BusinessError('Invoice sudah dibatalkan', StatusCode.BadRequest)
    }

    await this.invoiceRepo.update(id, { status: 'CANCELLED', cancelled_at: new Date() })
    return this.getOwnedInvoice(companyId, id)
  }

  // Sinkronkan payment_status invoice dengan status order (dipanggil setelah payment flow)
  async syncPaymentStatus(companyId: string, serviceOrderId: string): Promise<void> {
    const order = await this.orderRepo.findOne({
      where: { id: serviceOrderId, company_id: companyId }
    })
    if (!order) return

    await this.invoiceRepo.update(
      { service_order_id: order.id, company_id: companyId },
      { payment_status: order.payment_status }
    )
  }

  private async generateInvoiceNo(companyId: string): Promise<string> {
    const date = new Date()
    const ymd = date.toISOString().slice(0, 10).replace(/-/g, '')
    const prefix = `INV-${ymd}-`
    const count = await this.invoiceRepo.count({
      where: { company_id: companyId, invoice_no: Like(`${prefix}%`) }
    })
    return `${prefix}${String(count + 1).padStart(4, '0')}`
  }
}