// src/modules/identity/employee/entities/employee-position-history.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, JoinColumn, CreateDateColumn } from 'typeorm'
import { EmployeeEntity } from './employee.entity'

@Entity('employee_position_histories')
export class EmployeePositionHistoryEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  employee_id: string

  @ManyToOne(() => 'EmployeeEntity' as any, 'position_histories')
  @JoinColumn({ name: 'employee_id' })
  employee: any

  @Column({ type: 'uuid' })
  job_position_id: string

  @ManyToOne(() => 'JobPositionEntity' as any)
  @JoinColumn({ name: 'job_position_id' })
  job_position: any

  @Column({ type: 'date' })
  started_at: Date

  @Column({ type: 'date', nullable: true })
  ended_at: Date

  @Column({ type: 'varchar', length: 50, nullable: true })
  reason: string // "promotion", "demotion", "mutation", "new_hire"

  @Column({ type: 'text', nullable: true })
  notes: string

  @CreateDateColumn()
  created_at: Date
}