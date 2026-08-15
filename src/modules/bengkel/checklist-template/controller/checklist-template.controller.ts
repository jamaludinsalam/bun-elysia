// src/modules/bengkel/checklist-template/controller/checklist-template.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { ChecklistTemplateService } from '../service/checklist-template.service'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { UNIT_SUPERVISOR_ROLES, BENGKEL_ROLES } from '../../../../infrastructure/plugins/auth'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export const checklistTemplateController = new Elysia()
  .decorate('checklistTemplateService', new ChecklistTemplateService(dataSource))

  // GET /bengkel/checklist-templates
  .get('/', async ({ checklistTemplateService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    return { data: await checklistTemplateService.findAll(user.company_id) }
  })

  // GET /bengkel/checklist-templates/:id
  .get('/:id', async ({ params, checklistTemplateService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, BENGKEL_ROLES)

    const template = await checklistTemplateService.findById(params.id, user.company_id)
    if (!template) throw new BusinessError('Template tidak ditemukan', StatusCode.NotFound)
    return { data: template }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })

  // POST /bengkel/checklist-templates
  .post('/', async ({ body, checklistTemplateService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, UNIT_SUPERVISOR_ROLES)
    if (!user.company_id) throw new BusinessError('User belum terhubung ke company. Assign role & login ulang.', StatusCode.Forbidden)

    const template = await checklistTemplateService.create({ ...body, company_id: user.company_id })
    set.status = 201
    return { data: template }
  }, {
    body: t.Object({
      name: t.String({ minLength: 2 }),
      code: t.Optional(t.String()),
      is_default: t.Optional(t.Boolean()),
      items: t.Optional(t.Array(t.Object({
        label: t.String({ minLength: 1 }),
        sort_order: t.Optional(t.Integer())
      })))
    })
  })

  // PUT /bengkel/checklist-templates/:id
  .put('/:id', async ({ params, body, checklistTemplateService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, UNIT_SUPERVISOR_ROLES)

    const template = await checklistTemplateService.update(params.id, user.company_id, body)
    if (!template) throw new BusinessError('Template tidak ditemukan', StatusCode.NotFound)
    return { data: template }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) }),
    body: t.Object({
      name: t.Optional(t.String({ minLength: 2 })),
      code: t.Optional(t.String()),
      is_default: t.Optional(t.Boolean()),
      is_active: t.Optional(t.Boolean())
    })
  })

  // DELETE /bengkel/checklist-templates/:id
  .delete('/:id', async ({ params, checklistTemplateService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, UNIT_SUPERVISOR_ROLES)

    const deleted = await checklistTemplateService.remove(params.id, user.company_id)
    if (!deleted) throw new BusinessError('Template tidak ditemukan', StatusCode.NotFound)
    set.status = 204
    return null
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) })
  })

  // POST /bengkel/checklist-templates/:id/items
  .post('/:id/items', async ({ params, body, checklistTemplateService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, UNIT_SUPERVISOR_ROLES)

    const item = await checklistTemplateService.addItem(params.id, user.company_id, body)
    set.status = 201
    return { data: item }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }) }),
    body: t.Object({
      label: t.String({ minLength: 1 }),
      sort_order: t.Optional(t.Integer())
    })
  })

  // PUT /bengkel/checklist-templates/:id/items/:itemId
  .put('/:id/items/:itemId', async ({ params, body, checklistTemplateService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, UNIT_SUPERVISOR_ROLES)

    const item = await checklistTemplateService.updateItem(params.itemId, user.company_id, body)
    if (!item) throw new BusinessError('Item template tidak ditemukan', StatusCode.NotFound)
    return { data: item }
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }), itemId: t.String({ format: 'uuid' }) }),
    body: t.Object({
      label: t.Optional(t.String({ minLength: 1 })),
      sort_order: t.Optional(t.Integer()),
      is_active: t.Optional(t.Boolean())
    })
  })

  // DELETE /bengkel/checklist-templates/:id/items/:itemId
  .delete('/:id/items/:itemId', async ({ params, checklistTemplateService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'own')
    guardRole(user, UNIT_SUPERVISOR_ROLES)

    const deleted = await checklistTemplateService.removeItem(params.itemId, user.company_id)
    if (!deleted) throw new BusinessError('Item template tidak ditemukan', StatusCode.NotFound)
    set.status = 204
    return null
  }, {
    params: t.Object({ id: t.String({ format: 'uuid' }), itemId: t.String({ format: 'uuid' }) })
  })