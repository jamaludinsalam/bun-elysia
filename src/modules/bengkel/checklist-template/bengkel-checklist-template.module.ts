// src/modules/bengkel/checklist-template/bengkel-checklist-template.module.ts
import { Elysia } from 'elysia'
import { checklistTemplateController } from './controller/checklist-template.controller'

export const bengkelChecklistTemplateModule = new Elysia({ prefix: '/checklist-templates' })
  .use(checklistTemplateController)  // → /bengkel/checklist-templates