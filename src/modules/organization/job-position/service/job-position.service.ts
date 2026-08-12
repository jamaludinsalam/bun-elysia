// src/modules/organization/job-position/service/job-position.service.ts
import { Repository, DataSource } from 'typeorm'
import { JobPositionEntity } from '../entities/job-position.entity'

export interface CreateJobPositionDto {
  company_id?: string | any
  name: string
  code: string
  department?: string
  level?: number
  parent_id?: string | any
  description?: string
}

export interface UpdateJobPositionDto {
  name?: string
  code?: string
  department?: string
  level?: number
  parent_id?: string | any
  description?: string
  is_active?: boolean
}

export class JobPositionService {
  private repo: Repository<JobPositionEntity>

  constructor(dataSource: DataSource) {
    this.repo = dataSource.getRepository(JobPositionEntity)
  }

  async findAll(companyId?: string): Promise<JobPositionEntity[]> {
    const where = companyId ? { company_id: companyId } : {}
    return this.repo.find({
      where,
      relations: {
        parent: true, 
        subordinates: true
      },
      order: { level: 'ASC', name: 'ASC' }
    })
  }

  async findHierarchy(companyId?: string): Promise<JobPositionEntity[]> {
    // Ambil semua, lalu build tree di memory
    const positions = await this.findAll(companyId)
    const map = new Map<string, JobPositionEntity & { children?: JobPositionEntity[] }>()

    positions.forEach(p => {
      map.set(p.id, { ...p, children: [] })
    })

    const roots: JobPositionEntity[] = []

    map.forEach(p => {
      if (p.parent_id && map.has(p.parent_id)) {
        map.get(p.parent_id)!.children!.push(p)
      } else {
        roots.push(p)
      }
    })

    return roots
  }

  async findById(id: string): Promise<JobPositionEntity | null> {
    return this.repo.findOne({
      where: { id },
      relations: {
        parent: true,
        subordinates: true,
        company: true,
      } 
    })
  }

  async findByCode(code: string): Promise<JobPositionEntity | null> {
    return this.repo.findOne({ where: { code } })
  }

  async create(dto: CreateJobPositionDto): Promise<JobPositionEntity> {
    const position = this.repo.create(dto)
    return this.repo.save(position)
  }

  async update(id: string, dto: UpdateJobPositionDto): Promise<JobPositionEntity | null> {
    await this.repo.update(id, dto)
    return this.findById(id)
  }

  async remove(id: string): Promise<void> {
    await this.repo.delete(id)
  }
}