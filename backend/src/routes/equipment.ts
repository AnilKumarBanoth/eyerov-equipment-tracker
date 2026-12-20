import crypto from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { DbAdapter } from '../db/index.js';
import type { WebSocketHub } from '../ws/hub.js';
import {
  createEquipmentSchema,
  equipmentQuerySchema,
  updateEquipmentPatchSchema,
  updateEquipmentPutSchema,
  uuidParamSchema,
  type WsActor,
} from '../types.js';
import type { createAuthGuard } from './auth.js';

function getActor(request: FastifyRequest): WsActor | undefined {
  if (!request.authUser) return undefined;
  return {
    id: request.authUser.sub,
    name: request.authUser.name,
    email: request.authUser.email,
  };
}

function getOriginClientId(request: FastifyRequest): string | undefined {
  const header = request.headers['x-client-id'];
  if (typeof header === 'string' && header.trim().length > 0 && header.trim().length <= 100) {
    return header.trim();
  }
  return undefined;
}

export function registerEquipmentRoutes(
  app: FastifyInstance,
  deps: {
    db: DbAdapter;
    getWsHub: () => WebSocketHub | null;
    requireAuth: ReturnType<typeof createAuthGuard>;
  }
): void {
  // List equipment with optional filters + fleet summary
  app.get('/api/equipment', async (request, reply) => {
    const parsed = equipmentQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? 'Invalid query parameters',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const [items, summary] = await Promise.all([
      deps.db.listEquipment(parsed.data),
      deps.db.getEquipmentSummary(),
    ]);

    return reply.code(200).send({
      items,
      summary,
      count: items.length,
    });
  });

  // Get single equipment item
  app.get('/api/equipment/:id', async (request, reply) => {
    const param = uuidParamSchema.safeParse(request.params);
    if (!param.success) {
      return reply.code(400).send({
        error: param.error.issues[0]?.message ?? 'Invalid equipment ID',
      });
    }

    const item = await deps.db.getEquipmentById(param.data.id);
    if (!item) {
      return reply.code(404).send({
        error: 'Equipment item not found.',
      });
    }

    return reply.code(200).send(item);
  });

  // Create equipment item (auth required)
  app.post('/api/equipment', { preHandler: deps.requireAuth }, async (request, reply) => {
    const parsed = createEquipmentSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? 'Invalid equipment payload',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const created = await deps.db.createEquipment({
      id: crypto.randomUUID(),
      name: parsed.data.name,
      type: parsed.data.type,
      status: parsed.data.status,
      serial_number: parsed.data.serial_number ?? null,
      notes: parsed.data.notes ?? null,
    });

    deps.getWsHub()?.broadcast({
      event: 'equipment:created',
      data: created,
      actor: getActor(request),
      originClientId: getOriginClientId(request),
      timestamp: new Date().toISOString(),
    });

    return reply.code(201).send(created);
  });

  // Partial update equipment item (auth required)
  app.patch('/api/equipment/:id', { preHandler: deps.requireAuth }, async (request, reply) => {
    const param = uuidParamSchema.safeParse(request.params);
    if (!param.success) {
      return reply.code(400).send({
        error: param.error.issues[0]?.message ?? 'Invalid equipment ID',
      });
    }

    const parsed = updateEquipmentPatchSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? 'Invalid update payload',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const existing = await deps.db.getEquipmentById(param.data.id);
    if (!existing) {
      return reply.code(404).send({
        error: 'Equipment item not found.',
      });
    }

    const updated = await deps.db.updateEquipment(param.data.id, parsed.data);
    if (!updated) {
      return reply.code(404).send({
        error: 'Equipment item not found.',
      });
    }

    deps.getWsHub()?.broadcast({
      event: 'equipment:updated',
      data: updated,
      previousStatus: existing.status,
      actor: getActor(request),
      originClientId: getOriginClientId(request),
      timestamp: new Date().toISOString(),
    });

    return reply.code(200).send(updated);
  });

  // Full replace equipment item (auth required)
  app.put('/api/equipment/:id', { preHandler: deps.requireAuth }, async (request, reply) => {
    const param = uuidParamSchema.safeParse(request.params);
    if (!param.success) {
      return reply.code(400).send({
        error: param.error.issues[0]?.message ?? 'Invalid equipment ID',
      });
    }

    const parsed = updateEquipmentPutSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({
        error: parsed.error.issues[0]?.message ?? 'Invalid equipment payload',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const existing = await deps.db.getEquipmentById(param.data.id);
    if (!existing) {
      return reply.code(404).send({
        error: 'Equipment item not found.',
      });
    }

    const updated = await deps.db.updateEquipment(param.data.id, {
      name: parsed.data.name,
      type: parsed.data.type,
      status: parsed.data.status,
      serial_number: parsed.data.serial_number ?? null,
      notes: parsed.data.notes ?? null,
    });
    if (!updated) {
      return reply.code(404).send({
        error: 'Equipment item not found.',
      });
    }

    deps.getWsHub()?.broadcast({
      event: 'equipment:updated',
      data: updated,
      previousStatus: existing.status,
      actor: getActor(request),
      originClientId: getOriginClientId(request),
      timestamp: new Date().toISOString(),
    });

    return reply.code(200).send(updated);
  });

  // Delete equipment item (auth required)
  app.delete('/api/equipment/:id', { preHandler: deps.requireAuth }, async (request, reply) => {
    const param = uuidParamSchema.safeParse(request.params);
    if (!param.success) {
      return reply.code(400).send({
        error: param.error.issues[0]?.message ?? 'Invalid equipment ID',
      });
    }

    const deleted = await deps.db.deleteEquipment(param.data.id);
    if (!deleted) {
      return reply.code(404).send({
        error: 'Equipment item not found.',
      });
    }

    deps.getWsHub()?.broadcast({
      event: 'equipment:deleted',
      data: {
        id: deleted.id,
        name: deleted.name,
        type: deleted.type,
        status: deleted.status,
      },
      actor: getActor(request),
      originClientId: getOriginClientId(request),
      timestamp: new Date().toISOString(),
    });

    return reply.code(200).send({
      deleted: true,
      id: deleted.id,
      name: deleted.name,
    });
  });
}
