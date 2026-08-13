// src/index.ts
import "reflect-metadata"

import { Context, Elysia } from "elysia";
import { logDashboard, logTree, logBadge } from "./config/server-logger";
import { environment } from "./config/environtment.constant";
import dataSource from "./infrastructure/database/typeorm/postgres";
import { DataSource } from "typeorm";
import { responsePlugin } from "./infrastructure/plugins/response";
import { healthRouter } from "./infrastructure/plugins/health-router";

import { destination, pino } from "pino";
import { logixlysiaIns } from "./infrastructure/logger/logger";
import { organizationModule } from "./modules/organization/organization.module";
import { identityModule } from "./modules/identity/identity.module";
import { authorizationModule } from "./modules/authorization/authorization.module";
import { authPlugin } from "./infrastructure/plugins/auth.plugin";
import serverTiming from "@elysia/server-timing";
import { ip } from "elysia-ip";
import { bengkelModule } from "./modules/bengkel/bengkel.module";
import { fileUploadModule } from "./modules/file-upload/file-upload.module";
import { ensureBucket } from "./infrastructure/storage/minio";
import { purchasingModule } from "./modules/purchasing/purchasing.module";


const t0 = performance.now();
const APP_PORT = environment.appPort;
const APP_MODE  = environment.env

const app = new Elysia()
            .use(ip({ headersFirst: true }))
            .trace(async ({ onHandle }) => {
                onHandle(({ begin, onStop }) => {
                    onStop(({ end }) => {
                        console.log('handle took', end - begin, 'ms')
                    })
                })
            })
            // .use(serverTiming())
            // Initilize Database
            .decorate('database',dataSource)
            // Load response plugin duluan agar decorator & onError aktif secara global
            .use(responsePlugin())
            // Initilize Logger
            .use(logixlysiaIns)
            
            // 🔐 Auth plugin GLOBAL — harus sebelum semua protected routes
            .use(authPlugin)

            // ============= Load Module / Routes ==============
            .use(healthRouter)
            .use(authorizationModule)
            .use(organizationModule)
            .use(identityModule)
            .use(bengkelModule)
            .use(fileUploadModule)
            .use(purchasingModule)
            // .use(userModule)
            // ==================================================
            .listen(APP_PORT);

// Inisialisasi bucket MinIO (best-effort — jangan crash app kalau MinIO belum reachable)
ensureBucket().catch((error: any) =>
  console.error('⚠️ MinIO bucket init gagal:', error?.message ?? error)
);


const elapsed = performance.now() - t0;  
// @ts-ignore      
logTree(app, APP_PORT, APP_MODE, elapsed)
