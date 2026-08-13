// src/infrastructure/plugins/health.router.ts
import { Elysia } from 'elysia'
import { DataSource } from 'typeorm'
import { BusinessError, StatusCode } from './business-error'
import { Errors } from 'elysia-fault'
// import { ip } from 'elysia-ip'

export const healthRouter = new Elysia({ prefix: '/health' })
    // API /health
    .get('/', async ({ database }:any) => {
        try {
        // Cast type database agar TypeScript tahu ini adalah DataSource TypeORM
        const db = database as DataSource
        
        if (!db || !db.isInitialized) {
            throw new Error("Database connection is not initialized.")
        }

        // Query ringan untuk test ping ke database Postgres
        await db.query('SELECT 1')

        return {
            status: "UP",
            timestamp: new Date().toISOString(),
            services: {
            database: "CONNECTED",
            uptime: `${process.uptime().toFixed(2)}s`
            }
        }
        } catch (err: any) {
        throw new BusinessError(
            `Health check failed: ${err?.message || 'Unknown error'}`, 
            StatusCode.InternalServerError,
            // "SYSTEM_UNHEALTHY"
        )
        }
    }, {
        detail: { security: [] }
    })

    // API /string
    .get('/string', (context: any) => {
        return {
            app: context.ip,
        }
    }, {
        detail: { security: [] }
    })

