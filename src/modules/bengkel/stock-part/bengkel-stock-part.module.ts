// src/modules/bengkel/stock-part/bengkel-stock-part.module.ts
import { Elysia } from 'elysia'
import { stockPartController } from './controller/stock-part.controller'

export const bengkelStockPartModule = new Elysia({ prefix: '/stock-parts' })
  .use(stockPartController)  // → /bengkel/stock-parts