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
import { swagger } from "@elysiajs/swagger";

// Swagger UI HTML (di-serve manual via route /docs — lihat catatan di bawah)
function renderSwaggerHtml(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>SIGMA ERP - Bengkel API - Swagger</title>
  <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5/swagger-ui.css" />
  <style>
    body { margin: 0; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="https://unpkg.com/swagger-ui-dist@5/swagger-ui-bundle.js" crossorigin></script>
  <script>
    window.onload = () => {
      window.ui = SwaggerUIBundle({
        url: '/openapi/json',
        dom_id: '#swagger-ui',
        deepLinking: true,
        presets: [SwaggerUIBundle.presets.apis]
      });
    };
  </script>
</body>
</html>`
}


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

            // 📚 OpenAPI / Swagger — seluruh endpoint terdokumentasi otomatis
            // Catatan: HTML docs di-serve via route /docs sendiri (lihat renderSwaggerHtml)
            // karena static Response dari plugin dipecah oleh hook logixlysia (onAfterHandle/derive).
            .use(swagger({
              path: '/openapi',
              provider: 'swagger-ui',
              autoDarkMode: true,
              documentation: {
                info: {
                  title: 'SIGMA ERP - Bengkel API',
                  version: '1.0.50',
                  description:
                    'Backend ERP Bengkel (Bun + ElysiaJS + TypeORM + PostgreSQL).\n\n' +
                    'Sebagian besar endpoint dilindungi JWT Bearer — klik tombol **Authorize** lalu isi token dari POST /identity/auth/login.\n' +
                    'Response dibungkus: `{ success, data, error }`.\n\n' +
                    '**Role & scope:** superadmin (holding), pimpinan_anak_perusahaan (company), service_advisor_supervisor & mekanik_supervisor (unit), service_advisor & mekanik (own).'
                },
                components: {
                  securitySchemes: {
                    bearerAuth: {
                      type: 'http',
                      scheme: 'bearer',
                      bearerFormat: 'JWT',
                      description: 'Masukkan access token dari /identity/auth/login'
                    }
                  }
                },
                // Default: semua endpoint butuh Bearer token
                // Route publik (health, auth) di-override dengan detail.security: []
                security: [{ bearerAuth: [] }]
              }
            }))
            // Swagger UI HTML — dipasang sebagai route fungsi agar tidak terpecah oleh hook logixlysia
            .get('/docs', () =>
              new Response(renderSwaggerHtml(), {
                headers: { 'Content-Type': 'text/html; charset=utf-8' }
              }), {
              detail: { security: [] }
            })
            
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

export default app; 
