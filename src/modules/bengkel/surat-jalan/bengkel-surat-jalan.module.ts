// src/modules/bengkel/surat-jalan/bengkel-surat-jalan.module.ts
import { Elysia } from 'elysia'
import { suratJalanController } from './controller/surat-jalan.controller'

export const bengkelSuratJalanModule = new Elysia({ prefix: '/surat-jalan' })
  .use(suratJalanController)  // → /bengkel/surat-jalan