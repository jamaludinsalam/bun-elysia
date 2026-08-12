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
  jwt: {
    accessSecret: process.env.ACCESS_TOKEN_SECRET ?? 'at_token',
    refreshSecret: process.env.REFRESH_TOKEN_SECRET ?? 'rt_token',
    accessLife: process.env.ACCESS_TOKEN_LIFE ?? '1h',
    atExp: process.env.ACCESS_TOKEN_EXP ?? '15m',
    rtExp: process.env.REFRESH_TOKEN_EXP ??'12h'
  },
  fieldEncryptionKey: process.env.FIELD_ENCRYPTION_KEY ?? 'fieldEncryptKey'
}
