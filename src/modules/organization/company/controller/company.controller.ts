// src/modules/organization/company/controller/company.controller.ts
import { Elysia, t } from 'elysia'
import { CompanyService } from '../service/company.service'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { COMPANY_ADMIN_ROLES, HOLDING_ADMIN_ROLES } from '../../../../infrastructure/plugins/auth'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export const companyController = new Elysia()
  .decorate('companyService', new CompanyService(dataSource))

  // GET /organization/companies
  .get('/', async ({ companyService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'company')
    guardRole(user, COMPANY_ADMIN_ROLES)

    if (user.scope === 'holding') {
      const companies = await companyService.findAll()
      return { data: companies }
    }

    if (user.scope === 'company') {
      const company = await companyService.findById(user.company_id)
      return { data: company ? [company] : [] }
    }

    return { data: [] }
  })

  // GET /organization/companies/:id
  .get('/:id', async ({ params, companyService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'company')
    guardRole(user, COMPANY_ADMIN_ROLES)

    const company = await companyService.findById(params.id)
    if (!company) throw new BusinessError('Company not found', StatusCode.NotFound)
    return { data: company }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // POST /organization/companies
  .post('/', async ({ body, companyService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const existing = await companyService.findByCode(body.code)
    if (existing) throw new BusinessError('Company code already exists', StatusCode.Conflict)

    const company = await companyService.create(body)
    set.status = 201
    return { data: company }
  }, {
    body: t.Object({
      holding_id: t.String({ format: 'uuid' }),
      name: t.String({ minLength: 2 }),
      code: t.String({ minLength: 1, maxLength: 20 }),
      type: t.Optional(t.String({ default: 'bengkel' })),
      address: t.Optional(t.String())
    })
  })

  // PUT /organization/companies/:id
  .put('/:id', async ({ params, body, companyService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const company = await companyService.update(params.id, body)
    if (!company) throw new BusinessError('Company not found', StatusCode.NotFound)
    return { data: company }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      name: t.Optional(t.String()),
      code: t.Optional(t.String()),
      type: t.Optional(t.String()),
      address: t.Optional(t.String()),
      is_active: t.Optional(t.Boolean())
    })
  })

  // DELETE /organization/companies/:id
  .delete('/:id', async ({ params, companyService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const company = await companyService.findById(params.id)
    if (!company) throw new BusinessError('Company not found', StatusCode.NotFound)

    await companyService.remove(params.id)
    set.status = 204
    return null
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })