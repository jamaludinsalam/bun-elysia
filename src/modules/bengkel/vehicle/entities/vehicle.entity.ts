// src/modules/bengkel/vehicle/entities/vehicle.entity.ts
import { Entity, PrimaryGeneratedColumn, Column, Index, ManyToOne, JoinColumn, OneToMany, CreateDateColumn, UpdateDateColumn } from 'typeorm'


@Entity('vehicles')
@Index(['company_id', 'nomor_rangka'], { unique: true })
@Index(['company_id', 'plat_no'])
export class VehicleEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string

  @Column({ type: 'uuid' })
  company_id: string

  @Column({ type: 'uuid' })
  customer_id: string

  @ManyToOne(() => 'CustomerEntity' as any, 'vehicles')
  @JoinColumn({ name: 'customer_id' })
  customer: any

  @OneToMany(() => 'ServiceOrderEntity' as any, 'vehicle')
  service_orders: any[]

  // Identifier PERMANEN kendaraan (VIN) — unik per company.
  // Bukan plat nomor, karena plat bisa berubah.
  @Column({ type: 'varchar', length: 30 })
  nomor_rangka: string

  @Column({ type: 'varchar', length: 30, nullable: true })
  nomor_mesin: string

  // Plat nomor bisa berubah, bukan identifier utama
  @Column({ type: 'varchar', length: 15, nullable: true })
  plat_no: string

  @Column({ type: 'varchar', length: 50, nullable: true })
  merk: string

  @Column({ type: 'varchar', length: 50, nullable: true })
  model: string

  @Column({ type: 'int', nullable: true })
  tahun: number

  @Column({ type: 'varchar', length: 30, nullable: true })
  warna: string

  @Column({ type: 'int', nullable: true })
  kilometer: number

  @Column({ type: 'boolean', default: true })
  is_active: boolean

  @CreateDateColumn()
  created_at: Date

  @UpdateDateColumn()
  updated_at: Date
}