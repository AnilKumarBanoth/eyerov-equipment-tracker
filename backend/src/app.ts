import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import type { AppConfig } from './config.js';
import { parseCorsOrigins } from './config.js';
import { JwtService } from './auth/jwt.js';
import type { DbAdapter } from './db/index.js';
import { registerHealthRoutes } from './routes/health.js';
import { createAuthGuard, registerAuthRoutes } from './routes/auth.js';
import { registerEquipmentRoutes } from './routes/equipment.js';
import { WebSocketHub } from './ws/hub.js';

export interface AppContext {
  app: FastifyInstance;
  db: DbAdapter;
  jwtService: JwtService;
  attachWebSocket: () => WebSocketHub;
  getWsHub: () => WebSocketHub | null;
}

export async function buildApp(config: AppConfig, db: DbAdapter): Promise<AppContext> {
  const app = Fastify({
    logger:
      config.NODE_ENV === 'test'
        ? false
        : {
            level: config.NODE_ENV === 'production' ? 'info' : 'debug',
          },
  });

  await app.register(cors, {
    origin: parseCorsOrigins(config.CORS_ORIGIN),
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Client-Id'],
    credentials: true,
  });

  const jwtService = new JwtService(config.JWT_SECRET, config.JWT_EXPIRES_IN);
  const requireAuth = createAuthGuard(jwtService);

  let wsHub: WebSocketHub | null = null;
  const getWsHub = () => wsHub;

  const attachWebSocket = () => {
    if (wsHub) return wsHub;
    wsHub = new WebSocketHub({
      server: app.server,
      path: '/ws',
      jwtService,
      requireAuth: config.WS_REQUIRE_AUTH,
      logger: {
        info: (obj, msg) => app.log.info(obj, msg),
        warn: (obj, msg) => app.log.warn(obj, msg),
        error: (obj, msg) => app.log.error(obj, msg),
      },
    });
    return wsHub;
  };

  // Routes
  registerHealthRoutes(app, { db, getWsHub });
  registerAuthRoutes(app, { db, jwtService, requireAuth });
  registerEquipmentRoutes(app, { db, getWsHub, requireAuth });

  // Clean 404 handler
  app.setNotFoundHandler((_request, reply) => {
    return reply.code(404).send({
      error: 'Route not found.',
    });
  });

  // Consistent error handler
  app.setErrorHandler((error, _request, reply) => {
    const statusCode =
      typeof (error as { statusCode?: number }).statusCode === 'number'
        ? (error as { statusCode: number }).statusCode
        : 500;

    if (statusCode >= 500) {
      app.log.error({ err: error }, 'Unhandled server error');
      return reply.code(500).send({
        error: 'Internal server error.',
      });
    }

    return reply.code(statusCode).send({
      error: error instanceof Error ? error.message : 'Request failed.',
    });
  });

  return { app, db, jwtService, attachWebSocket, getWsHub };
}
