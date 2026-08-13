// src/config/environtment.constant.ts

export const environment = {
  env: process.env.NODE_ENV,
  appPort: +(process.env.APP_PORT ?? '3002'),
  database: {
    postgres: {
      name: process.env.DB_NAME,
      username: process.env.DB_USER,
      password: process.env.DB_PASS,
      port: process.env.DB_PORT,
      host: process.env.DB_HOST,
    }
    
  },
  storage: {
    minio: {
      endpoint: process.env.MINIO_ENDPOINT ?? 'localhost',
      port: +(process.env.MINIO_PORT ?? '9000'),
      useSSL: process.env.MINIO_USE_SSL === 'true',
      accessKey: process.env.MINIO_ACCESS_KEY ?? 'minioadmin',
      secretKey: process.env.MINIO_SECRET_KEY ?? 'minioadmin',
      bucket: process.env.MINIO_BUCKET ?? 'sigma-files',
      region: process.env.MINIO_REGION ?? 'us-east-1',
      // Durasi presigned URL (detik). PUT 10 menit, GET 30 menit.
      presignedPutExpires: +(process.env.MINIO_PRESIGNED_PUT_EXPIRES ?? '600'),
      presignedGetExpires: +(process.env.MINIO_PRESIGNED_GET_EXPIRES ?? '1800'),
      // Umur record pending_confirmation sebelum di-cleanup (jam)
      pendingCleanupAfterHours: +(process.env.MINIO_PENDING_CLEANUP_HOURS ?? '1'),
    }
  },
  jwt: {
    accessSecret: process.env.ACCESS_TOKEN_SECRET ?? 'at_token',
    refreshSecret: process.env.REFRESH_TOKEN_SECRET ?? 'rt_token',
    accessLife: process.env.ACCESS_TOKEN_LIFE ?? '1h',
    atExp: process.env.ACCESS_TOKEN_EXP ?? '15m',
    rtExp: process.env.REFRESH_TOKEN_EXP ??'12h'
  },
  fieldEncryptionKey: process.env.FIELD_ENCRYPTION_KEY ?? 'fieldEncryptKey'
}
