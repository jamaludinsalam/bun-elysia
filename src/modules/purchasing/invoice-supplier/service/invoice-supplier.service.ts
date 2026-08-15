// src/modules/purchasing/invoice-supplier/service/invoice-supplier.service.ts
import { Repository, DataSource } from 'typeorm'
import { InvoiceSupplierEntity } from '../entities/invoice-supplier.entity'
import { FileUploadService } from '../../../file-upload/service/file-upload.service'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

/**
 * Service Invoice Supplier.
 *
 * Integrasi file-upload: TIDAK menulis logic upload sendiri —
 * cukup memanggil `FileUploadService` (module file-upload yang reusable).
 */
export class InvoiceSupplierService {
  private invoiceRepo: Repository<InvoiceSupplierEntity>
  private fileUploadService: FileUploadService

  constructor(dataSource: DataSource) {
    this.invoiceRepo = dataSource.getRepository(InvoiceSupplierEntity)
    this.fileUploadService = new FileUploadService(dataSource)
  }

  private async getOwnedInvoice(companyId: string, id: string): Promise<InvoiceSupplierEntity> {
    const invoice = await this.invoiceRepo.findOne({ where: { id, company_id: companyId } })
    if (!invoice) throw new BusinessError('Invoice supplier tidak ditemukan', StatusCode.NotFound)
    return invoice
  }

  async create(companyId: string, dto: {
    supplier_name: string
    invoice_no: string
    amount?: number
    notes?: string
  }): Promise<InvoiceSupplierEntity> {
    const invoice = this.invoiceRepo.create({
      company_id: companyId,
      supplier_name: dto.supplier_name,
      invoice_no: dto.invoice_no,
      amount: dto.amount ?? 0,
      status: 'DRAFT',
      notes: dto.notes,
    })
    const saved = await this.invoiceRepo.save(invoice)
    saved.amount = Number(saved.amount)
    return saved
  }

  async findAll(companyId: string): Promise<InvoiceSupplierEntity[]> {
    const invoices = await this.invoiceRepo.find({ where: { company_id: companyId }, order: { created_at: 'DESC' } })
    invoices.forEach((i) => (i.amount = Number(i.amount)))
    return invoices
  }

  /** Untuk pimpinan_holding: semua invoice supplier lintas company. */
  async findAllAll(): Promise<InvoiceSupplierEntity[]> {
    const invoices = await this.invoiceRepo.find({ order: { created_at: 'DESC' } })
    invoices.forEach((i) => (i.amount = Number(i.amount)))
    return invoices
  }

  /**
   * Step 1-5 upload bukti transfer: invoice harus valid & milik company pemanggil,
   * baru meminta presigned PUT URL dari FileUploadService.
   */
  async requestPaymentProofUpload(companyId: string, invoiceId: string, dto: {
    filename: string
    content_type: string
    uploadedBy?: string
  }) {
    const invoice = await this.getOwnedInvoice(companyId, invoiceId)

    if (invoice.status === 'PAID' || invoice.status === 'COMPLETED') {
      throw new BusinessError('Invoice sudah lunas — tidak bisa upload bukti transfer lagi', StatusCode.Conflict)
    }

    // Delegasikan ke module file-upload — object_key di-generate di sana
    return this.fileUploadService.presign({
      filename: dto.filename,
      contentType: dto.content_type,
      uploadableType: 'payment_proof',
      uploadableId: invoice.id,
      companyId,
      uploadedBy: dto.uploadedBy,
    })
  }

  /** Step 8-9: verifikasi HeadObject & tandai upload selesai. */
  async confirmPaymentProof(companyId: string, invoiceId: string, fileUploadId: string) {
    await this.getOwnedInvoice(companyId, invoiceId)
    return this.fileUploadService.confirm(fileUploadId, { company_id: companyId, scope: 'company' })
  }

  /** List bukti transfer + presigned GET URL untuk display. */
  async listPaymentProofs(companyId: string, invoiceId: string) {
    await this.getOwnedInvoice(companyId, invoiceId)

    const files = await this.fileUploadService.findForEntity('payment_proof', invoiceId)
    const proofs = []
    for (const file of files) {
      // Generate presigned GET URL per file — tidak disimpan di DB
      const { url } = await this.fileUploadService.getPresignedGetUrl(file.id, { company_id: companyId, scope: 'company' })
      proofs.push({
        id: file.id,
        original_filename: file.original_filename,
        content_type: file.content_type,
        size_bytes: file.size_bytes,
        url,
      })
    }
    return proofs
  }

  /** Untuk pimpinan_holding: list bukti tanpa filter company. */
  async listPaymentProofsAll(invoiceId: string) {
    const files = await this.fileUploadService.findForEntity('payment_proof', invoiceId)
    const proofs = []
    for (const file of files) {
      const { url } = await this.fileUploadService.getPresignedGetUrl(file.id)
      proofs.push({
        id: file.id,
        original_filename: file.original_filename,
        content_type: file.content_type,
        size_bytes: file.size_bytes,
        url,
      })
    }
    return proofs
  }
}