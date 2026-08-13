// src/modules/bengkel/surat-jalan/controller/surat-jalan.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { SuratJalanService } from '../service/surat-jalan.service'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { BENGKEL_ROLES, SA_ORDER_ROLES } from '../../../../infrastructure/plugins/auth'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export const suratJalanController = new Elysia()
  .decorate('suratJalanService', new SuratJalanService(dataSource))

  // GET /bengkel/surat-jalan
  .get('/', async ({ query, suratJalanService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const list = await suratJalanService.findAll(user.company_id, query.status)
    return { data: list }
  }, {
    query: t.Object({
      status: t.Optional(t.Union([t.Literal('RELEASED'), t.Literal('CANCELLED')]))
    })
  })

  // GET /bengkel/surat-jalan/:id
  .get('/:id', async ({ params, suratJalanService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)

    const sj = await suratJalanService.findById(user.company_id, params.id)
    if (!sj) throw new BusinessError('Surat jalan tidak ditemukan', StatusCode.NotFound)
    return { data: sj }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })

  // POST /bengkel/surat-jalan  (dari order CLOSED & lunas)
  .post('/', async ({ body, suratJalanService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, SA_ORDER_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const sj = await suratJalanService.create(user.company_id, {
      ...body,
      company_id: user.company_id,
      created_by: user.id
    })
    set.status = 201
    return { data: sj }
  }, {
    body: t.Object({
      service_order_id: t.String({ format: 'uuid' }),
      notes: t.Optional(t.String())
    })
  })

  // POST /bengkel/surat-jalan/:id/cancel
  .post('/:id/cancel', async ({ params, suratJalanService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, SA_ORDER_ROLES)

    const sj = await suratJalanService.cancel(user.company_id, params.id)
    if (!sj) throw new BusinessError('Surat jalan tidak ditemukan', StatusCode.NotFound)
    return { data: sj }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })