// src/modules/bengkel/invoice-customer/controller/invoice-customer.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { InvoiceCustomerService } from '../service/invoice-customer.service'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { BENGKEL_ROLES, SA_ORDER_ROLES } from '../../../../infrastructure/plugins/auth'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export const invoiceCustomerController = new Elysia()
  .decorate('invoiceCustomerService', new InvoiceCustomerService(dataSource))

  // GET /bengkel/invoices-customer
  .get('/', async ({ query, invoiceCustomerService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const invoices = await invoiceCustomerService.findAll(user.company_id, query.status)
    return { data: invoices }
  }, {
    query: t.Object({
      status: t.Optional(t.Union([t.Literal('ISSUED'), t.Literal('CANCELLED')]))
    })
  })

  // GET /bengkel/invoices-customer/:id
  .get('/:id', async ({ params, invoiceCustomerService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)

    const invoice = await invoiceCustomerService.findById(user.company_id, params.id)
    if (!invoice) throw new BusinessError('Invoice tidak ditemukan', StatusCode.NotFound)
    return { data: invoice }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })

  // POST /bengkel/invoices-customer  (dari order CLOSED)
  .post('/', async ({ body, invoiceCustomerService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, SA_ORDER_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const invoice = await invoiceCustomerService.create(user.company_id, {
      ...body,
      company_id: user.company_id,
      created_by: user.id
    })
    set.status = 201
    return { data: invoice }
  }, {
    body: t.Object({
      service_order_id: t.String({ format: 'uuid' }),
      discount: t.Optional(t.Number({ minimum: 0 })),
      tax_percent: t.Optional(t.Number({ minimum: 0 })),
      notes: t.Optional(t.String())
    })
  })

  // POST /bengkel/invoices-customer/:id/cancel
  .post('/:id/cancel', async ({ params, invoiceCustomerService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, SA_ORDER_ROLES)

    const invoice = await invoiceCustomerService.cancel(user.company_id, params.id)
    if (!invoice) throw new BusinessError('Invoice tidak ditemukan', StatusCode.NotFound)
    return { data: invoice }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })