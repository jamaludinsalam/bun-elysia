// src/infrastructure/plugins/response.ts

import { Elysia } from 'elysia'
import { BusinessError } from './business-error'

export interface BackendResponse<T = any> {
  success: boolean
  data: T | null
  error: {
    code: string
    message: string
    details: any
  } | null
}

export const responsePlugin = () => (app: Elysia) =>
  app
    .decorate('resHelper', {
        error: (status: number, message: string, details: any = null): Response => {
            return new Response(
            JSON.stringify({
                success: false,
                data: null,
                error: { message, details }
            }),
            {
                status,
                headers: { 'Content-Type': 'application/json;charset=utf-8' }
            }
            )
        }
    })
    
    // 2. MAP RESPONSE UNTUK JALUR SUKSES (Tetap dipertahankan)
    // @ts-ignore
    .mapResponse(({ responseValue, set }) => {
      if (responseValue === undefined || responseValue === null) {
        return new Response(
          JSON.stringify({ success: true, data: null, error: null }),
          { headers: { 'Content-Type': 'application/json' } }
        )
      }

      // Jika yang lewat adalah instance Response langsung (seperti dari onError baru kita), loloskan saja
      if (responseValue instanceof Response) {
        return responseValue
      }

      // Jangan bungkus dokumen OpenAPI (spek Swagger) — biarkan serialisasi default
      if (responseValue && typeof responseValue === 'object' && 'openapi' in responseValue) {
        return undefined
      }

      if (
        responseValue && 
        typeof responseValue === 'object' && 
        'success' in responseValue && 
        ('data' in responseValue || 'error' in responseValue)
      ) {
        return undefined 
      }

      set.headers['content-type'] = 'application/json;charset=utf-8'
      return JSON.stringify({
        success: true,
        data: responseValue,
        error: null
      })
    })

    // 3. SESUAIKAN PARAMETER ONERROR (Kirim HTTP Status langsung ke helper)
    .onError(({ code, error, resHelper }) => {
        if (error instanceof BusinessError) {
            return resHelper.error(error.status, error.message)
        }

      // 2. Error bawaan Elysia (Hanya kirim 3 argumen: status, message, details)
        if (code === 'NOT_FOUND') {
            return resHelper.error(404, 'Route atau resource tidak ditemukan.', error?.message)
        }
        
        if (code === 'VALIDATION') {
            return resHelper.error(400, 'Validasi data gagal.', error.all)
        }

        if (code === 'PARSE') {
            return resHelper.error(400, 'Gagal memproses request body.', error?.message)
        }

        if (code === 'INTERNAL_SERVER_ERROR') {
            return resHelper.error(500, 'Terjadi kesalahan internal pada server.', error?.message)
        }

        //@ts-ignore
        return resHelper.error(500, 'Terjadi kesalahan yang tidak diketahui.', error?.message)
        })