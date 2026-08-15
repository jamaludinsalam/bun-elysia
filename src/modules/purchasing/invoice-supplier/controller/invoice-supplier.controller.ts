// src/modules/purchasing/invoice-supplier/controller/invoice-supplier.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { InvoiceSupplierService } from '../service/invoice-supplier.service'
import { guardAuth, guardPermission } from '../../../../infrastructure/plugins/auth.guard'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export const invoiceSupplierController = new Elysia()
  .decorate('invoiceSupplierService', new InvoiceSupplierService(dataSource))

  // GET /invoices-supplier
  .get('/', async ({ invoiceSupplierService, ...ctx }) => {
    const user = await guardAuth(ctx)
    await guardPermission(user, 'invoice_supplier', 'read', 'own', dataSource)

    // pimpinan_holding: lihat semua invoice supplier lintas company
    if (user.scope === 'holding') {
      return { data: await invoiceSupplierService.findAllAll() }
    }
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company.', StatusCode.Forbidden)

    return { data: await invoiceSupplierService.findAll(user.company_id) }
  })

  // POST /invoices-supplier
  .post('/', async ({ body, invoiceSupplierService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    await guardPermission(user, 'invoice_supplier', 'create', 'own', dataSource)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company.', StatusCode.Forbidden)

    const invoice = await invoiceSupplierService.create(user.company_id, body)
    set.status = 201
    return { data: invoice }
  }, {
    body: t.Object({
      supplier_name: t.String({ minLength: 1 }),
      invoice_no: t.String({ minLength: 1 }),
      amount: t.Optional(t.Number({ minimum: 0 })),
      notes: t.Optional(t.String())
    })
  })

  // ─── Integrasi file-upload: bukti transfer ───

  // POST /invoices-supplier/:id/payment-proof/presign  (Finance)
  // → presigned PUT URL untuk upload bukti transfer langsung ke MinIO
  .post('/:id/payment-proof/presign', async ({ params, body, invoiceSupplierService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    await guardPermission(user, 'invoice_supplier', 'update', 'own', dataSource)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company.', StatusCode.Forbidden)

    const result = await invoiceSupplierService.requestPaymentProofUpload(user.company_id, params.id, {
      filename: body.filename,
      content_type: body.content_type,
      uploadedBy: user.id,
    })
    set.status = 201
    return { data: result }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) }),
    body: t.Object({
      filename: t.String({ minLength: 1 }),
      content_type: t.String({ minLength: 1 })
    })
  })

  // POST /invoices-supplier/:id/payment-proof/:fileId/confirm  (Finance)
  // → verifikasi HeadObject MinIO, status record jadi 'active'
  .post('/:id/payment-proof/:fileId/confirm', async ({ params, invoiceSupplierService, ...ctx }) => {
    const user = await guardAuth(ctx)
    await guardPermission(user, 'invoice_supplier', 'update', 'own', dataSource)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company.', StatusCode.Forbidden)

    const record = await invoiceSupplierService.confirmPaymentProof(user.company_id, params.id, params.fileId)
    return { data: record }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' }),
      fileId: t.String({ format: 'uuid' })
    })
  })

  // GET /invoices-supplier/:id/payment-proof  (Finance)
  // → list bukti transfer + presigned GET URL
  .get('/:id/payment-proof', async ({ params, invoiceSupplierService, ...ctx }) => {
    const user = await guardAuth(ctx)
    await guardPermission(user, 'invoice_supplier', 'read', 'own', dataSource)

    if (user.scope === 'holding') {
      return { data: await invoiceSupplierService.listPaymentProofsAll(params.id) }
    }
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company.', StatusCode.Forbidden)

    return { data: await invoiceSupplierService.listPaymentProofs(user.company_id, params.id) }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })