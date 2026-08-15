// src/infrastructure/database/typeorm/postgres/index.ts

import path from 'node:path'

import { DataSource } from 'typeorm'

import { environment } from '../../../../config/environtment.constant'
import { CompanyEntity } from '../../../../modules/organization/company/entities/company.entity'
import { UnitEntity } from '../../../../modules/organization/unit/entities/unit.entity'
import { UserEntity } from '../../../../modules/identity/user/entities/user.entity'
import { HoldingEntity } from '../../../../modules/organization/holding/entities/holding.entity'
import { JobPositionEntity } from '../../../../modules/organization/job-position/entities/job-position.entity'
import { EmployeeEntity } from '../../../../modules/identity/employee/entities/employee.entity'
import { EmployeePositionHistoryEntity } from '../../../../modules/identity/employee/entities/employee-position-history.entity'
import { RoleEntity } from '../../../../modules/authorization/role/entities/role.entity'
import { RolePermissionEntity } from '../../../../modules/authorization/role/entities/role-permission.entity'
import { CompanyUserRoleEntity } from '../../../../modules/authorization/role/entities/company-user-role.entity'
import { PermissionEntity } from '../../../../modules/authorization/role/entities/permission.entity'
import { RefreshTokenEntity } from '../../../../modules/identity/auth/entities/refresh-token.entity'
import { CustomerEntity } from '../../../../modules/bengkel/customer/entities/customer.entity'
import { VehicleEntity } from '../../../../modules/bengkel/vehicle/entities/vehicle.entity'
import { ServiceOrderEntity } from '../../../../modules/bengkel/service-order/entities/service-order.entity'
import { ServiceOrderItemEntity } from '../../../../modules/bengkel/service-order/entities/service-order-item.entity'
import { ChecklistItemEntity } from '../../../../modules/bengkel/service-order/entities/checklist-item.entity'
import { ChecklistTemplateEntity } from '../../../../modules/bengkel/checklist-template/entities/checklist-template.entity'
import { ChecklistTemplateItemEntity } from '../../../../modules/bengkel/checklist-template/entities/checklist-template-item.entity'
import { FileUploadEntity } from '../../../../modules/file-upload/entities/file-upload.entity'
import { InvoiceSupplierEntity } from '../../../../modules/purchasing/invoice-supplier/entities/invoice-supplier.entity'
import { JobStandardEntity } from '../../../../modules/bengkel/job-standard/entities/job-standard.entity'
import { PartEntity } from '../../../../modules/bengkel/stock-part/entities/part.entity'
import { StockMovementEntity } from '../../../../modules/bengkel/stock-part/entities/stock-movement.entity'
import { SupplierEntity } from '../../../../modules/purchasing/supplier/entities/supplier.entity'
import { SupplierPriceListEntity } from '../../../../modules/purchasing/supplier/entities/supplier-price-list.entity'
import { SupplierPriceHistoryEntity } from '../../../../modules/purchasing/supplier/entities/supplier-price-history.entity'
import { InvoiceCustomerEntity } from '../../../../modules/bengkel/invoice-customer/entities/invoice-customer.entity'
import { SuratJalanEntity } from '../../../../modules/bengkel/surat-jalan/entities/surat-jalan.entity'
import { PurchaseRequestEntity } from '../../../../modules/purchasing/purchase-request/entities/purchase-request.entity'
import { PurchaseRequestItemEntity } from '../../../../modules/purchasing/purchase-request/entities/purchase-request-item.entity'
import { PurchaseOrderEntity } from '../../../../modules/purchasing/purchase-order/entities/purchase-order.entity'
import { PurchaseOrderItemEntity } from '../../../../modules/purchasing/purchase-order/entities/purchase-order-item.entity'
import { GoodsReceiptEntity } from '../../../../modules/purchasing/goods-receipt/entities/goods-receipt.entity'
import { GoodsReceiptItemEntity } from '../../../../modules/purchasing/goods-receipt/entities/goods-receipt-item.entity'

const dataSource = new DataSource({
  type: 'postgres',
  // // url: process.env.POSTGRES_URL,
  // host: environment.database.postgres.host,
  // port: Number(environment.database.postgres.port),
  // username: environment.database.postgres.username,
  // password: environment.database.postgres.password,
  // database: environment.database.postgres.name,
  ...(process.env.NODE_ENV === 'production' || process.env.POSTGRES_URL
  ? { 
      url: process.env.POSTGRES_URL,
      // Aktifkan SSL untuk production (biasanya wajib di Vercel/Neon/Render)
      ssl: { rejectUnauthorized: false } 
    }
  : {
      // Menggunakan detail host & port untuk development
      host: environment.database.postgres.host,
      port: Number(environment.database.postgres.port),
      username: environment.database.postgres.username,
      password: environment.database.postgres.password,
      database: environment.database.postgres.name,
    }),
  
  entities: [
    UserEntity,
    RefreshTokenEntity,
    EmployeeEntity,
    EmployeePositionHistoryEntity,

    RoleEntity,
    RolePermissionEntity,
    CompanyUserRoleEntity,
    PermissionEntity,

    CompanyEntity,
    UnitEntity,
    HoldingEntity,
    JobPositionEntity,

    CustomerEntity,
    VehicleEntity,

    ServiceOrderEntity,
    ServiceOrderItemEntity,
    ChecklistItemEntity,
    ChecklistTemplateEntity,
    ChecklistTemplateItemEntity,

    FileUploadEntity,

    InvoiceSupplierEntity,

    JobStandardEntity,
    PartEntity,
    StockMovementEntity,

    SupplierEntity,
    SupplierPriceListEntity,
    SupplierPriceHistoryEntity,

    InvoiceCustomerEntity,
    SuratJalanEntity,

    PurchaseRequestEntity,
    PurchaseRequestItemEntity,
    PurchaseOrderEntity,
    PurchaseOrderItemEntity,
    GoodsReceiptEntity,
    GoodsReceiptItemEntity,

    // path.join(__dirname, '../../../../modules/**/entities/*.entity.{ts,js}')
  ],
  migrations: [
    path.join(__dirname, '..', '..', 'migrations/*{.ts,.js}'),
  ],
  // synchronize: environment.env === 'development',
  synchronize: true,
  logging: false,
  // logging: environment.env === 'development',
    // Performance
  poolSize: 10,
  extra: {
    max: 10,
    connectionTimeoutMillis: 5000,
  }
})


try {
  await dataSource.initialize()
  console.log('✅ Postgres connected')
} catch (error) {
  console.error('Error during Data Source initialization', error)
  process.exit(1) // <- tambahkan ini, biar nggak listen kalau DB gagal konek
}

export default dataSource;