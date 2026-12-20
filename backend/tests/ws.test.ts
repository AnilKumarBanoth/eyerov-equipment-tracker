import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { buildApp, type AppContext } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { SqliteAdapter } from '../src/db/sqlite.js';
import { seedDatabase } from '../src/db/seed.js';
import type { WsEvent } from '../src/types.js';

function waitForEvent(
  ws: WebSocket,
  predicate: (event: WsEvent) => boolean,
  timeoutMs = 5000
): Promise<WsEvent> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off('message', onMessage);
      reject(new Error(`Timed out waiting for WebSocket event after ${timeoutMs}ms`));
    }, timeoutMs);

    const onMessage = (raw: WebSocket.RawData) => {
      const event = JSON.parse(raw.toString()) as WsEvent;
      if (predicate(event)) {
        clearTimeout(timer);
        ws.off('message', onMessage);
        resolve(event);
      }
    };

    ws.on('message', onMessage);
  });
}

function connectWs(url: string): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });
}

describe('Real-Time Multi-Client WebSocket Broadcasts', () => {
  let ctx: AppContext;
  let baseUrl: string;
  let wsUrl: string;
  let token: string;

  const config = loadConfig({
    NODE_ENV: 'test',
    DB_CLIENT: 'sqlite',
    SQLITE_PATH: ':memory:',
    JWT_SECRET: 'test-ws-secret-eyerov-vitest-1234567890',
    DEMO_USER_EMAIL: 'operator@eyerov.local',
    DEMO_USER_PASSWORD: 'TestPassword@2026',
    AUTO_SEED: 'false',
  });

  beforeAll(async () => {
    const db = new SqliteAdapter(':memory:');
    await db.migrate();
    await seedDatabase(db, config);
    ctx = await buildApp(config, db);
    ctx.attachWebSocket();
    await ctx.app.listen({ host: '127.0.0.1', port: 0 });
    const addr = ctx.app.server.address();
    if (!addr || typeof addr === 'string') {
      throw new Error('Unexpected server address');
    }
    baseUrl = `http://127.0.0.1:${addr.port}`;
    wsUrl = `ws://127.0.0.1:${addr.port}/ws`;

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'operator@eyerov.local',
        password: 'TestPassword@2026',
      }),
    });
    const loginBody = (await loginRes.json()) as { token: string };
    token = loginBody.token;
  });

  afterAll(async () => {
    await ctx.getWsHub()?.close();
    await ctx.app.close();
    await ctx.db.close();
  });

  it('broadcasts created, updated, and deleted events to multiple connected clients', async () => {
    const tabA = await connectWs(`${wsUrl}?token=${encodeURIComponent(token)}`);
    const tabB = await connectWs(wsUrl);

    try {
      // 1. CREATE broadcast
      const createdPromiseA = waitForEvent(tabA, (e) => e.event === 'equipment:created');
      const createdPromiseB = waitForEvent(tabB, (e) => e.event === 'equipment:created');

      const createRes = await fetch(`${baseUrl}/api/equipment`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Client-Id': 'tab-a',
        },
        body: JSON.stringify({
          name: 'DeepSea Sonar S9',
          type: 'Sensor / Sonar',
          status: 'AVAILABLE',
        }),
      });
      expect(createRes.status).toBe(201);
      const created = (await createRes.json()) as { id: string; name: string };

      const [evtCreateA, evtCreateB] = await Promise.all([createdPromiseA, createdPromiseB]);
      expect(evtCreateA.event).toBe('equipment:created');
      expect(evtCreateB.event).toBe('equipment:created');
      if (evtCreateB.event === 'equipment:created') {
        expect(evtCreateB.data.id).toBe(created.id);
        expect(evtCreateB.originClientId).toBe('tab-a');
        expect(evtCreateB.timestamp).toBeTruthy();
      }

      // 2. UPDATE broadcast (status switch AVAILABLE -> DEPLOYED)
      const updatedPromiseA = waitForEvent(tabA, (e) => e.event === 'equipment:updated');
      const updatedPromiseB = waitForEvent(tabB, (e) => e.event === 'equipment:updated');

      const patchRes = await fetch(`${baseUrl}/api/equipment/${created.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
          'X-Client-Id': 'tab-a',
        },
        body: JSON.stringify({ status: 'DEPLOYED' }),
      });
      expect(patchRes.status).toBe(200);

      const [evtUpdateA, evtUpdateB] = await Promise.all([updatedPromiseA, updatedPromiseB]);
      expect(evtUpdateA.event).toBe('equipment:updated');
      if (evtUpdateB.event === 'equipment:updated') {
        expect(evtUpdateB.data.status).toBe('DEPLOYED');
        expect(evtUpdateB.previousStatus).toBe('AVAILABLE');
      }

      // 3. DELETE broadcast
      const deletedPromiseA = waitForEvent(tabA, (e) => e.event === 'equipment:deleted');
      const deletedPromiseB = waitForEvent(tabB, (e) => e.event === 'equipment:deleted');

      const delRes = await fetch(`${baseUrl}/api/equipment/${created.id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      expect(delRes.status).toBe(200);

      const [evtDelA, evtDelB] = await Promise.all([deletedPromiseA, deletedPromiseB]);
      expect(evtDelA.event).toBe('equipment:deleted');
      if (evtDelB.event === 'equipment:deleted') {
        expect(evtDelB.data.id).toBe(created.id);
      }
    } finally {
      tabA.close();
      tabB.close();
    }
  });

  it('responds to application-level ping heartbeats', async () => {
    const client = await connectWs(wsUrl);
    try {
      const pongPromise = waitForEvent(client, (e) => e.event === 'system:pong');
      client.send(JSON.stringify({ event: 'system:ping' }));
      const pong = await pongPromise;
      expect(pong.event).toBe('system:pong');
    } finally {
      client.close();
    }
  });
});
