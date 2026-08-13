// src/modules/bengkel/customer/controller/customer.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { CustomerService } from '../service/customer.service'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { BENGKEL_ROLES } from '../../../../infrastructure/plugins/auth'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export const customerController = new Elysia()
  .decorate('customerService', new CustomerService(dataSource))

  // GET /bengkel/customers
  .get('/', async ({ customerService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const customers = await customerService.findAll(user.company_id)
    return { data: customers }
  })

  // GET /bengkel/customers/:id
  .get('/:id', async ({ params, customerService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)

    const customer = await customerService.findById(params.id, user.company_id)
    if (!customer) throw new BusinessError('Customer not found', StatusCode.NotFound)
    return { data: customer }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /bengkel/customers
  .post('/', async ({ body, customerService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const customer = await customerService.create({
      ...body,
      customer_type: body.customer_type ?? 'individual',
      company_id: user.company_id
    })
    set.status = 201
    return { data: customer }
  }, {
    body: t.Object({
      customer_type: t.Optional(t.Union([t.Literal('individual'), t.Literal('corporate')])),
      name: t.String({ minLength: 2 }),
      phone: t.Optional(t.String()),
      email: t.Optional(t.String({ format: 'email' })),
      address: t.Optional(t.String()),
      npwp: t.Optional(t.String()),
      pic_name: t.Optional(t.String()),
      pic_phone: t.Optional(t.String())
    })
  })

  // PUT /bengkel/customers/:id
  .put('/:id', async ({ params, body, customerService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)

    const customer = await customerService.update(params.id, user.company_id, body)
    if (!customer) throw new BusinessError('Customer not found', StatusCode.NotFound)
    return { data: customer }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      customer_type: t.Optional(t.Union([t.Literal('individual'), t.Literal('corporate')])),
      name: t.Optional(t.String({ minLength: 2 })),
      phone: t.Optional(t.String()),
      email: t.Optional(t.String({ format: 'email' })),
      address: t.Optional(t.String()),
      npwp: t.Optional(t.String()),
      pic_name: t.Optional(t.String()),
      pic_phone: t.Optional(t.String()),
      is_active: t.Optional(t.Boolean())
    })
  })

  // DELETE /bengkel/customers/:id
  .delete('/:id', async ({ params, customerService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)

    const deleted = await customerService.remove(params.id, user.company_id)
    if (!deleted) throw new BusinessError('Customer not found', StatusCode.NotFound)
    set.status = 204
    return null
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })