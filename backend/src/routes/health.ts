import type { FastifyInstance } from 'fastify';
import type { DbAdapter } from '../db/index.js';
import type { WebSocketHub } from '../ws/hub.js';

export function registerHealthRoutes(
  app: FastifyInstance,
  deps: { db: DbAdapter; getWsHub: () => WebSocketHub | null }
): void {
  app.get('/api/health', async (_request, reply) => {
    try {
      const { latencyMs } = await deps.db.ping();
      const hub = deps.getWsHub();
      return reply.code(200).send({
        status: 'ok',
        service: 'eyerov-equipment-tracker-api',
        database: {
          client: deps.db.client,
          status: 'connected',
          latencyMs,
        },
        websocket: {
          clients: hub?.clientCount ?? 0,
        },
        uptimeSeconds: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      app.log.error({ err }, 'Health check database ping failed');
      return reply.code(503).send({
        status: 'degraded',
        service: 'eyerov-equipment-tracker-api',
        database: {
          client: deps.db.client,
          status: 'disconnected',
        },
        timestamp: new Date().toISOString(),
      });
    }
  });
}
