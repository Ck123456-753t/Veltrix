import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import cookie from '@fastify/cookie';
import type { AppConfig } from './config/env.js';
import { authenticationRoutes } from './core/authentication/authentication.routes.js';
import { institutionalRoutes } from './routes/institutional.routes.js';
import { contextRoutes } from './core/context/context.routes.js';
import { governanceRoutes } from './core/governance/governance.routes.js';
import { academicRoutes } from './core/academic/academic.routes.js';
import { academicOperationsRoutes } from './core/academic/academic-operations.routes.js';
import { platformAuthenticationRoutes } from './core/platform/platform-authentication.routes.js';
import { platformInstitutionRoutes } from './core/platform/platform-institution.routes.js';
import { platformOperatorRoutes } from './core/platform/platform-operator.routes.js';
import { studentCoreRoutes } from './core/student-services/student-core.routes.js';
import { accommodationRoutes } from './core/student-services/accommodation.routes.js';
import { facilitiesRoutes } from './core/student-services/facilities.routes.js';
import { attachmentRoutes } from './core/student-services/attachment.routes.js';
import { graduateRoutes } from './core/student-services/graduate.routes.js';
import { studentAdministrationRoutes } from './core/student-services/student-administration.routes.js';

export async function buildApp(appConfig: AppConfig) {
  const app = Fastify({
    logger: {
      level: appConfig.LOG_LEVEL
    },
    trustProxy: appConfig.NODE_ENV === 'production'
  });

  await app.register(helmet);

  await app.register(cors, {
    origin: appConfig.APP_ORIGINS,
    credentials: true
  });

  await app.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute'
  });

  await app.register(cookie);

  await app.register(authenticationRoutes, {
    production: appConfig.NODE_ENV === 'production'
  });

  await app.register(platformAuthenticationRoutes, {
    production: appConfig.NODE_ENV === 'production'
  });

  await app.register(platformInstitutionRoutes);
  await app.register(platformOperatorRoutes);

  await app.register(contextRoutes, {
    production: appConfig.NODE_ENV === 'production',
    allowedOrigins: appConfig.APP_ORIGINS
  });

  await app.register(institutionalRoutes);
  await app.register(governanceRoutes, { allowedOrigins: appConfig.APP_ORIGINS });
  await app.register(academicRoutes, { allowedOrigins: appConfig.APP_ORIGINS });
  await app.register(academicOperationsRoutes, { allowedOrigins: appConfig.APP_ORIGINS });
  await app.register(studentCoreRoutes, { allowedOrigins: appConfig.APP_ORIGINS });
  await app.register(accommodationRoutes, { allowedOrigins: appConfig.APP_ORIGINS });
  await app.register(facilitiesRoutes, { allowedOrigins: appConfig.APP_ORIGINS });
  await app.register(attachmentRoutes, { allowedOrigins: appConfig.APP_ORIGINS });
  await app.register(graduateRoutes, { allowedOrigins: appConfig.APP_ORIGINS });
  await app.register(studentAdministrationRoutes, { allowedOrigins: appConfig.APP_ORIGINS });

  app.get('/api/health', async () => ({
    success: true,
    service: 'VELTRIX Institutional API',
    status: 'operational',
    timestamp: new Date().toISOString()
  }));

  app.get('/api/health/database', async (_request, reply) => {
    const mongoose = await import('mongoose');
    const connected = mongoose.default.connection.readyState === 1;

    if (!connected) {
      return reply.code(503).send({
        success: false,
        database: 'disconnected'
      });
    }

    return {
      success: true,
      database: 'connected'
    };
  });

  return app;
}
