// src/modules/purchasing/goods-receipt/goods-receipt.module.ts
import { Elysia } from 'elysia'
import { goodsReceiptController } from './controller/goods-receipt.controller'

export const goodsReceiptModule = new Elysia({ prefix: '/goods-receipts' })
  .use(goodsReceiptController)