// src/modules/identity/employee/controller/employee.controller.ts
import { Elysia, t } from 'elysia'
import dataSource from '../../../../infrastructure/database/typeorm/postgres'
import { EmployeeService } from '../service/employee.service'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'
import { guardAuth, guardRole, guardScope } from '../../../../infrastructure/plugins/auth.guard'
import { HOLDING_ADMIN_ROLES } from '../../../../infrastructure/plugins/auth'

export const employeeController = new Elysia()
  .decorate('employeeService', new EmployeeService(dataSource))

  // POST /identity/employees
  .post('/', async ({ body, employeeService, set, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    try {
      const employee = await employeeService.create({
        ...body,
        hire_date: new Date(body.hire_date),
        resignation_date: body.resignation_date ? new Date(body.resignation_date) : undefined
      })
      set.status = 201
      return { data: employee }
    } catch (e: any) {
      if (e instanceof BusinessError) throw e
      throw new BusinessError(e.message, StatusCode.InternalServerError)
    }
  }, {
    body: t.Object({
      user_id: t.String({ format: 'uuid' }),
      full_name: t.String({ minLength: 2 }),
      nik: t.String({ minLength: 15, maxLength: 16 }),
      npwp: t.Optional(t.String()),
      bpjs_kesehatan: t.Optional(t.String()),
      bpjs_ketenagakerjaan: t.Optional(t.String()),
      bank_name: t.Optional(t.String()),
      bank_account_no: t.Optional(t.String()),
      bank_account_holder: t.Optional(t.String()),
      job_position_id: t.Optional(t.String({ format: 'uuid' })),
      job_title: t.Optional(t.String()),
      hire_date: t.String({ format: 'date' }),
      resignation_date: t.Optional(t.String({ format: 'date' }))
    })
  })

  // GET /identity/employees/
  .get('/', async ({ employeeService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const employee = await employeeService.findAll()
    return { data: employee }
  })

  // GET /identity/employees/:id
  .get('/:id', async ({ params, employeeService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const employee = await employeeService.findById(params.id)
    if (!employee) throw new BusinessError('Employee not found', StatusCode.NotFound)
    return { data: employee }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })

  // PUT /identity/employees/:id/job-position
  .put('/:id/job-position', async ({ params, body, employeeService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const employee = await employeeService.updateJobPosition(params.id, body)
    if (!employee) throw new BusinessError('Employee not found', StatusCode.NotFound)
    return { data: employee }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    }),
    body: t.Object({
      job_position_id: t.String({ format: 'uuid' }),
      reason: t.Union([t.Literal('promotion'), t.Literal('demotion'), t.Literal('mutation')]),
      notes: t.Optional(t.String())
    })
  })

  // GET /identity/employees/:id/position-history
  .get('/:id/position-history', async ({ params, employeeService, ...ctx }) => {
    const user = await guardAuth(ctx)
    guardScope(user, 'holding')
    guardRole(user, HOLDING_ADMIN_ROLES)

    const employee = await employeeService.findById(params.id)
    if (!employee) throw new BusinessError('Employee not found', StatusCode.NotFound)
    const history = await employeeService.getPositionHistory(params.id)
    return { data: history }
  }, {
    params: t.Object({
      id: t.String({ format: 'uuid' })
    })
  })