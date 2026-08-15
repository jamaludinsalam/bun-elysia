// src/modules/bengkel/checklist-template/service/checklist-template.service.ts
import { Repository, DataSource } from 'typeorm'
import { ChecklistTemplateEntity } from '../entities/checklist-template.entity'
import { ChecklistTemplateItemEntity } from '../entities/checklist-template-item.entity'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export interface CreateTemplateItemDto {
  label: string
  sort_order?: number
}

export interface CreateTemplateDto {
  company_id: string
  name: string
  code?: string
  is_default?: boolean
  items?: CreateTemplateItemDto[]
}

export interface UpdateTemplateDto {
  name?: string
  code?: string
  is_default?: boolean
  is_active?: boolean
}

export class ChecklistTemplateService {
  private templateRepo: Repository<ChecklistTemplateEntity>
  private itemRepo: Repository<ChecklistTemplateItemEntity>

  constructor(dataSource: DataSource) {
    this.templateRepo = dataSource.getRepository(ChecklistTemplateEntity)
    this.itemRepo = dataSource.getRepository(ChecklistTemplateItemEntity)
  }

  async findAll(companyId: string): Promise<ChecklistTemplateEntity[]> {
    const templates = await this.templateRepo.find({
      where: { company_id: companyId },
      order: { name: 'ASC' },
    })
    for (const tpl of templates) {
      ;(tpl as any).items = await this.itemRepo.find({
        where: { template_id: tpl.id, is_active: true },
        order: { sort_order: 'ASC', created_at: 'ASC' },
      })
    }
    return templates
  }

  async findById(id: string, companyId: string): Promise<ChecklistTemplateEntity | null> {
    const template = await this.templateRepo.findOne({
      where: { id, company_id: companyId },
    })
    if (!template) return null

    ;(template as any).items = await this.itemRepo.find({
      where: { template_id: template.id, is_active: true },
      order: { sort_order: 'ASC', created_at: 'ASC' },
    })
    return template
  }

  async create(dto: CreateTemplateDto): Promise<ChecklistTemplateEntity> {
    const dup = await this.templateRepo.findOne({
      where: { company_id: dto.company_id, name: dto.name },
    })
    if (dup) throw new BusinessError(`Template "${dto.name}" sudah ada`, StatusCode.BadRequest)

    if (dto.is_default) {
      await this.templateRepo.update({ company_id: dto.company_id }, { is_default: false })
    }

    const template = await this.templateRepo.save(
      this.templateRepo.create({
        company_id: dto.company_id,
        name: dto.name,
        code: dto.code,
        is_default: dto.is_default ?? false,
      })
    )

    if (dto.items?.length) {
      const entities = dto.items.map((i, idx) =>
        this.itemRepo.create({
          template_id: template.id,
          label: i.label,
          sort_order: i.sort_order ?? idx,
        })
      )
      await this.itemRepo.save(entities)
    }

    const created = await this.findById(template.id, dto.company_id)
    if (!created) throw new BusinessError('Gagal memuat template setelah dibuat', StatusCode.InternalServerError)
    return created
  }

  async update(id: string, companyId: string, dto: UpdateTemplateDto): Promise<ChecklistTemplateEntity | null> {
    const existing = await this.templateRepo.findOne({ where: { id, company_id: companyId } })
    if (!existing) return null

    if (dto.name && dto.name !== existing.name) {
      const dup = await this.templateRepo.findOne({
        where: { company_id: companyId, name: dto.name },
      })
      if (dup) throw new BusinessError(`Template "${dto.name}" sudah ada`, StatusCode.BadRequest)
    }

    if (dto.is_default) {
      await this.templateRepo.update({ company_id: companyId }, { is_default: false })
    }

    await this.templateRepo.update(id, dto)
    return this.findById(id, companyId)
  }

  async remove(id: string, companyId: string): Promise<boolean> {
    const existing = await this.templateRepo.findOne({ where: { id, company_id: companyId } })
    if (!existing) return false

    await this.itemRepo.update({ template_id: id }, { is_active: false })
    await this.templateRepo.update(id, { is_active: false })
    return true
  }

  // ─── Items ───
  async addItem(templateId: string, companyId: string, dto: CreateTemplateItemDto): Promise<ChecklistTemplateItemEntity> {
    const template = await this.templateRepo.findOne({ where: { id: templateId, company_id: companyId } })
    if (!template) throw new BusinessError('Template tidak ditemukan', StatusCode.NotFound)

    const maxOrder = await this.itemRepo
      .createQueryBuilder('i')
      .select('COALESCE(MAX(i.sort_order), 0)', 'max')
      .where('i.template_id = :templateId', { templateId })
      .getRawOne()
    const nextOrder = Number(maxOrder?.max ?? 0) + 1

    const item = this.itemRepo.create({
      template_id: templateId,
      label: dto.label,
      sort_order: dto.sort_order ?? nextOrder,
    })
    return this.itemRepo.save(item)
  }

  async updateItem(itemId: string, companyId: string, dto: { label?: string; sort_order?: number; is_active?: boolean }): Promise<ChecklistTemplateItemEntity | null> {
    const item = await this.itemRepo
      .createQueryBuilder('i')
      .innerJoin('checklist_templates', 't', 't.id = i.template_id')
      .where('i.id = :itemId', { itemId })
      .andWhere('t.company_id = :companyId', { companyId })
      .getOne()
    if (!item) return null

    await this.itemRepo.update(itemId, dto)
    return this.itemRepo.findOne({ where: { id: itemId } })
  }

  async removeItem(itemId: string, companyId: string): Promise<boolean> {
    const item = await this.itemRepo
      .createQueryBuilder('i')
      .innerJoin('checklist_templates', 't', 't.id = i.template_id')
      .where('i.id = :itemId', { itemId })
      .andWhere('t.company_id = :companyId', { companyId })
      .getOne()
    if (!item) return false

    await this.itemRepo.update(itemId, { is_active: false })
    return true
  }
}