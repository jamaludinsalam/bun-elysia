// src/modules/bengkel/service-order/controller/service-order.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { ServiceOrderService } from '../service/service-order.service'
import { InvoiceCustomerService } from '../../invoice-customer/service/invoice-customer.service'
import { guardAuth, guardRole, guardScope, guardPermission } from '../../../../infrastructure/plugins/auth.guard'
import { BENGKEL_ROLES, SA_ORDER_ROLES, WORKSHOP_ROLES, FINANCE_ROLES } from '../../../../infrastructure/plugins/auth'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export const serviceOrderController = new Elysia()
  .decorate('serviceOrderService', new ServiceOrderService(dataSource))
  .decorate('invoiceCustomerService', new InvoiceCustomerService(dataSource))

  // GET /bengkel/service-orders?status=DRAFT
  .get('/', async ({ query, serviceOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const orders = await serviceOrderService.findAll(user.company_id, query.status)
    return { data: orders }
  }, {
    query: t.Object({
      status: t.Optional(t.String())
    })
  })

  // GET /bengkel/service-orders/checklist-templates (daftar template untuk dropdown)
  .get('/checklist-templates', async ({ serviceOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'checklist', 'read', 'own', dataSource)

    return { data: await serviceOrderService.listTemplates(user.company_id) }
  })

  // GET /bengkel/service-orders/:id
  .get('/:id', async ({ params, serviceOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)

    const order = await serviceOrderService.findById(user.company_id, params.id)
    if (!order) throw new BusinessError('Service order not found', StatusCode.NotFound)
    return { data: order }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /bengkel/service-orders (Intake — SA)
  .post('/', async ({ body, serviceOrderService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, SA_ORDER_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const order = await serviceOrderService.create({
      ...body,
      company_id: user.company_id
    })
    set.status = 201
    return { data: order }
  }, {
    body: t.Object({
      vehicle_id: t.String({ format: 'uuid' }),
      customer_id: t.String({ format: 'uuid' }),
      sa_employee_id: t.Optional(t.String({ format: 'uuid' })),
      mechanic_id: t.Optional(t.String({ format: 'uuid' })),
      complaint: t.Optional(t.String()),
      notes: t.Optional(t.String())
    })
  })

  // PUT /bengkel/service-orders/:id (hanya saat DRAFT — SA)
  .put('/:id', async ({ params, body, serviceOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, SA_ORDER_ROLES)

    const order = await serviceOrderService.update(user.company_id, params.id, body)
    if (!order) throw new BusinessError('Service order not found', StatusCode.NotFound)
    return { data: order }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      vehicle_id: t.Optional(t.String({ format: 'uuid' })),
      customer_id: t.Optional(t.String({ format: 'uuid' })),
      sa_employee_id: t.Optional(t.String({ format: 'uuid' })),
      mechanic_id: t.Optional(t.String({ format: 'uuid' })),
      complaint: t.Optional(t.String()),
      notes: t.Optional(t.String())
    })
  })

    // POST /bengkel/service-orders/:id/checklist/load-template (SA pilih/ganti template standar)
  .post('/:id/checklist/load-template', async ({ params, body, serviceOrderService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'checklist', 'create', 'own', dataSource)

    const checklist = await serviceOrderService.loadTemplateToOrder(user.company_id, params.id, body.template_id)
    set.status = 201
    return { data: checklist }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      template_id: t.String({ format: 'uuid' })
    })
  })

  // POST /bengkel/service-orders/:id/checklist (SA membuat checklist)
  .post('/:id/checklist', async ({ params, body, serviceOrderService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'checklist', 'create', 'own', dataSource)

    const checklist = await serviceOrderService.addChecklist(user.company_id, params.id, body.items, user.id)
    set.status = 201
    return { data: checklist }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      items: t.Array(t.Object({
        label: t.String({ minLength: 1 }),
        result: t.Union([t.Literal('OK'), t.Literal('NOT_OK'), t.Literal('NA')]),
        notes: t.Optional(t.String())
      }))
    })
  })

  // PUT /bengkel/service-orders/:id/checklist/:itemId (Mekanik/SA mengisi hasil pemeriksaan)
  .put('/:id/checklist/:itemId', async ({ params, body, serviceOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'checklist', 'update', 'own', dataSource)

    const item = await serviceOrderService.updateChecklistItem(user.company_id, params.id, params.itemId, body, user.id)
    if (!item) throw new BusinessError('Checklist item tidak ditemukan', StatusCode.NotFound)
    return { data: item }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' }),
      itemId: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      result: t.Optional(t.Union([t.Literal('OK'), t.Literal('NOT_OK'), t.Literal('NA')])),
      notes: t.Optional(t.String())
    })
  })

  // POST /bengkel/service-orders/:id/items (SA menyusun estimasi jasa/part)
  .post('/:id/items', async ({ params, body, serviceOrderService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'estimation', 'create', 'own', dataSource)

    const item = await serviceOrderService.addItem(user.company_id, params.id, body)
    set.status = 201
    return { data: item }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      item_type: t.Union([t.Literal('service'), t.Literal('part')]),
      description: t.String({ minLength: 1 }),
      qty: t.Optional(t.Number({ minimum: 1 })),
      unit_price: t.Optional(t.Number({ minimum: 0 })),
      standard_minutes: t.Optional(t.Number({ minimum: 0 })),
      part_id: t.Optional(t.Nullable(t.String({ format: 'uuid' }))),
      notes: t.Optional(t.String())
    })
  })

  // PUT /bengkel/service-orders/:id/items/:itemId (SA mengedit item estimasi)
  .put('/:id/items/:itemId', async ({ params, body, serviceOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'estimation', 'update', 'own', dataSource)

    const item = await serviceOrderService.updateItem(user.company_id, params.id, params.itemId, body)
    if (!item) throw new BusinessError('Item not found', StatusCode.NotFound)
    return { data: item }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' }),
      itemId: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      description: t.Optional(t.String({ minLength: 1 })),
      qty: t.Optional(t.Number({ minimum: 1 })),
      unit_price: t.Optional(t.Number({ minimum: 0 })),
      standard_minutes: t.Optional(t.Number({ minimum: 0 })),
      part_id: t.Optional(t.String({ format: 'uuid' })),
      notes: t.Optional(t.String())
    })
  })

  // DELETE /bengkel/service-orders/:id/items/:itemId (SA hapus item estimasi)
  .delete('/:id/items/:itemId', async ({ params, serviceOrderService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'estimation', 'update', 'own', dataSource)

    const deleted = await serviceOrderService.removeItem(user.company_id, params.id, params.itemId)
    if (!deleted) throw new BusinessError('Item not found', StatusCode.NotFound)
    set.status = 204
    return null
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' }),
      itemId: t.String({ format: 'uuid' })
    })
  })

  // POST /bengkel/service-orders/:id/submit-estimate (SA — finalisasi estimasi)
  .post('/:id/submit-estimate', async ({ params, serviceOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'estimation', 'update', 'own', dataSource)

    const order = await serviceOrderService.submitEstimate(user.company_id, params.id)
    if (!order) throw new BusinessError('Service order not found', StatusCode.NotFound)
    return { data: order }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /bengkel/service-orders/:id/approve (SA/SA_supervisor approve estimasi)
  .post('/:id/approve', async ({ params, serviceOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'estimation', 'approve', 'own', dataSource)

    const order = await serviceOrderService.approveEstimate(user.company_id, params.id, user.id)
    if (!order) throw new BusinessError('Service order not found', StatusCode.NotFound)
    return { data: order }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /bengkel/service-orders/:id/customer-approve (SA — konfirmasi customer atas estimasi)
  .post('/:id/customer-approve', async ({ params, serviceOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    await guardPermission(user, 'service_order', 'update', 'own', dataSource)

    const order = await serviceOrderService.customerApprove(user.company_id, params.id)
    if (!order) throw new BusinessError('Service order not found', StatusCode.NotFound)
    return { data: order }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /bengkel/service-orders/:id/start-work (Mekanik)
  .post('/:id/start-work', async ({ params, body, serviceOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, WORKSHOP_ROLES)

    const order = await serviceOrderService.startWork(user.company_id, params.id, body.mechanic_id)
    if (!order) throw new BusinessError('Service order not found', StatusCode.NotFound)
    return { data: order }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      mechanic_id: t.Optional(t.String({ format: 'uuid' }))
    })
  })

  // POST /bengkel/service-orders/:id/complete (Mekanik)
  .post('/:id/complete', async ({ params, serviceOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, WORKSHOP_ROLES)

    const order = await serviceOrderService.completeWork(user.company_id, params.id)
    if (!order) throw new BusinessError('Service order not found', StatusCode.NotFound)
    return { data: order }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /bengkel/service-orders/:id/close (SA — administrasi penutupan)
  .post('/:id/close', async ({ params, serviceOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, SA_ORDER_ROLES)

    const order = await serviceOrderService.closeOrder(user.company_id, params.id)
    if (!order) throw new BusinessError('Service order not found', StatusCode.NotFound)
    return { data: order }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /bengkel/service-orders/:id/payment (SA — terima pembayaran)
  .post('/:id/payment', async ({ params, body, serviceOrderService, invoiceCustomerService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, SA_ORDER_ROLES)

    const order = await serviceOrderService.receivePayment(user.company_id, params.id, body)
    if (!order) throw new BusinessError('Service order not found', StatusCode.NotFound)
    await invoiceCustomerService.syncPaymentStatus(user.company_id, params.id)
    return { data: order }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      amount: t.Number({ minimum: 1 }),
      method: t.Union([t.Literal('CASH'), t.Literal('EDC'), t.Literal('QRIS'), t.Literal('TRANSFER')]),
      reference: t.Optional(t.String())
    })
  })

  // POST /bengkel/service-orders/:id/handover (SA — setoran ke Finance)
  .post('/:id/handover', async ({ params, serviceOrderService, invoiceCustomerService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, SA_ORDER_ROLES)

    const order = await serviceOrderService.handoverToFinance(user.company_id, params.id)
    if (!order) throw new BusinessError('Service order not found', StatusCode.NotFound)
    await invoiceCustomerService.syncPaymentStatus(user.company_id, params.id)
    return { data: order }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /bengkel/service-orders/:id/reconcile (Finance — rekonsiliasi kas)
  .post('/:id/reconcile', async ({ params, serviceOrderService, invoiceCustomerService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, FINANCE_ROLES)

    const order = await serviceOrderService.reconcile(user.company_id, params.id, user.id)
    if (!order) throw new BusinessError('Service order not found', StatusCode.NotFound)
    await invoiceCustomerService.syncPaymentStatus(user.company_id, params.id)
    return { data: order }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /bengkel/service-orders/:id/cancel (SA)
  .post('/:id/cancel', async ({ params, body, serviceOrderService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, SA_ORDER_ROLES)

    const order = await serviceOrderService.cancel(user.company_id, params.id, body.reason)
    if (!order) throw new BusinessError('Service order not found', StatusCode.NotFound)
    return { data: order }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      reason: t.String({ minLength: 1 })
    })
  })