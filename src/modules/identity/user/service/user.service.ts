// src/modules/identity/user/service/user.service.ts
import { Repository, DataSource, Not } from 'typeorm'
import { UserEntity } from '../entities/user.entity'
import { BusinessError, StatusCode } from '../../../../infrastructure/plugins/business-error'

export interface CreateUserDto {
  email: string
  phone?: string
  password_hash: string
}

export interface UpdateUserDto {
  email?: string
  phone?: string
  is_active?: boolean
}

export class UserService {
  private repo: Repository<UserEntity>

  constructor(dataSource: DataSource) {
    this.repo = dataSource.getRepository(UserEntity)
  }

  async findAll(): Promise<UserEntity[]| any> {
    try{
      const find =  await this.repo.find({
        select: {
            id: true,
            email: true,
            is_active: true,
            email_verified: true,
            created_at: true
        },
        order: { created_at: 'DESC' }
      })
      return find
    } catch (e:any) {
      throw new BusinessError(e, StatusCode.InternalServerError)
    }
    
  }

  async findById(id: string): Promise<UserEntity | null> {
    return this.repo.findOne({
        where: { id },
        select: {
            id: true,
            email: true,
            is_active: true,
            email_verified: true,
            created_at: true,
            deleted_at: false
        },
    })
  }

  async findByIdWithDeleted(id: string): Promise<UserEntity | null> {
    return this.repo.findOne({
        where: { id },
        withDeleted: true,
        select: {
            id: true,
            email: true,
            is_active: true,
            email_verified: true,
            created_at: true,
            deleted_at: false
        },
    })
  }

  async findByEmail(email: string): Promise<UserEntity | null> {
    return this.repo.findOne({ where: { email } })
  }

  async create(dto: CreateUserDto): Promise<UserEntity> {
    const user = this.repo.create(dto)
    return this.repo.save(user)
  }

  async update(id: string, dto: UpdateUserDto): Promise<UserEntity | null> {
    await this.repo.update(id, dto)
    return this.findById(id)
  }

  async remove(id: string): Promise<any> {
    const check = await this.repo.findOne({
      where: { id: id }
    })
    await this.repo.update(id, { is_active: false})
    await this.repo.softDelete(id)

    return {
      message: "Sukses menghapus"
    }
    // return check
  }

  async reactivate(id: string): Promise<any> {
    const update = await this.repo.update(id, {
      //@ts-ignore
      deleted_at: null,
      is_active: true
    })

    return update
  }
}