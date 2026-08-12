// logger.ts
import logixlysia from 'logixlysia'

export const logixlysiaIns = logixlysia({
  config: {
    requestId: false,
    showStartupMessage: true,
    startupMessageFormat: 'banner', // or 'banner'
    logFilePath: './logs/app.log',
    logRotation: {
        maxSize: '100m',
        interval: '1d',
        maxFiles: '30d',
        compress: true
    },
    pino: {
      level: 'info',
      base: { 
        service: process.env.npm_package_name,
        version: process.env.npm_package_version
      }
    },
    logFilter: {
        level: process.env.NODE_ENV === 'production' 
            ? ['ERROR', 'WARNING']
            : ['DEBUG', 'INFO', 'WARNING', 'ERROR']
    }
  }
})

// Export Pino instance for standalone use
export const logger = logixlysiaIns.store.pino

