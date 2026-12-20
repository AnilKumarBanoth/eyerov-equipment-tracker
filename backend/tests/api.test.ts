import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp, type AppContext } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { SqliteAdapter } from '../src/db/sqlite.js';
import { seedDatabase } from '../src/db/seed.js';

describe('EyeROV Equipment Tracker API', () => {
  let ctx: AppContext;
  let token: string;
  let createdId: string;

  const config = loadConfig({
    NODE_ENV: 'test',
    DB_CLIENT: 'sqlite',
    SQLITE_PATH: ':memory:',
    JWT_SECRET: 'test-secret-eyerov-vitest-1234567890',
    DEMO_USER_EMAIL: 'operator@eyerov.local',
    DEMO_USER_PASSWORD: 'TestPassword@2026',
    DEMO_USER_NAME: 'Test Operator',
    AUTO_SEED: 'false',
  });

  beforeAll(async () => {
    const db = new SqliteAdapter(':memory:');
    await db.migrate();
    await seedDatabase(db, config);
    ctx = await buildApp(config, db);
    await ctx.app.ready();
  });

  afterAll(async () => {
    await ctx.app.close();
    await ctx.db.close();
  });

  it('GET /api/health returns service and database status', async () => {
    const res = await ctx.app.inject({ method: 'GET', url: '/api/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe('ok');
    expect(body.database.status).toBe('connected');
  });

  it('rejects unauthenticated write requests with 401', async () => {
    const postRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/equipment',
      payload: { name: 'Unauthorized ROV', type: 'ROV', status: 'AVAILABLE' },
    });
    expect(postRes.statusCode).toBe(401);

    const listRes = await ctx.app.inject({ method: 'GET', url: '/api/equipment' });
    const firstId = listRes.json().items[0].id;

    const patchRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/equipment/${firstId}`,
      payload: { status: 'DEPLOYED' },
    });
    expect(patchRes.statusCode).toBe(401);

    const delRes = await ctx.app.inject({
      method: 'DELETE',
      url: `/api/equipment/${firstId}`,
    });
    expect(delRes.statusCode).toBe(401);
  });

  it('authenticates seeded demo operator and rejects invalid credentials', async () => {
    const badRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'operator@eyerov.local', password: 'wrong-password' },
    });
    expect(badRes.statusCode).toBe(401);

    const goodRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { email: 'operator@eyerov.local', password: 'TestPassword@2026' },
    });
    expect(goodRes.statusCode).toBe(200);
    const body = goodRes.json();
    expect(body.token).toBeTruthy();
    expect(body.user.email).toBe('operator@eyerov.local');
    expect(body.user.password_hash).toBeUndefined();
    token = body.token;

    const meRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/auth/me',
      headers: { authorization: `Bearer ${token}` },
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json().user.name).toBe('Test Operator');
  });

  it('supports registering a new operator and prevents duplicates with 409', async () => {
    const regRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        name: 'Meera Krishnan',
        email: 'meera@eyerov.local',
        password: 'StrongPassword#2026',
      },
    });
    expect(regRes.statusCode).toBe(201);
    expect(regRes.json().token).toBeTruthy();

    const dupRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/auth/register',
      payload: {
        name: 'Meera Dup',
        email: 'meera@eyerov.local',
        password: 'StrongPassword#2026',
      },
    });
    expect(dupRes.statusCode).toBe(409);
  });

  it('lists seeded equipment and supports search, type, and status filters', async () => {
    const allRes = await ctx.app.inject({ method: 'GET', url: '/api/equipment' });
    expect(allRes.statusCode).toBe(200);
    const allBody = allRes.json();
    expect(allBody.items.length).toBe(12);
    expect(allBody.summary.total).toBe(12);

    const searchRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/equipment?search=TUNA',
    });
    expect(searchRes.statusCode).toBe(200);
    // Matches EyeROV TUNA-04, EyeROV TUNA-02, plus Tether & Sonar referencing TUNA-04 in notes
    expect(searchRes.json().items.length).toBe(4);

    const serialSearchRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/equipment?search=ER-TUNA',
    });
    expect(serialSearchRes.statusCode).toBe(200);
    expect(serialSearchRes.json().items.length).toBe(2);

    const filterRes = await ctx.app.inject({
      method: 'GET',
      url: '/api/equipment?type=ROV&status=DEPLOYED',
    });
    expect(filterRes.statusCode).toBe(200);
    expect(filterRes.json().items.length).toBe(1);
    expect(filterRes.json().items[0].name).toBe('EyeROV TUNA-04');
  });

  it('validates payloads and returns 400 on bad input and 404 on unknown UUID', async () => {
    const badCreate = await ctx.app.inject({
      method: 'POST',
      url: '/api/equipment',
      headers: { authorization: `Bearer ${token}` },
      payload: { name: '   ', type: 'ROV', status: 'INVALID_STATUS' },
    });
    expect(badCreate.statusCode).toBe(400);

    const badId = await ctx.app.inject({
      method: 'GET',
      url: '/api/equipment/not-a-uuid',
    });
    expect(badId.statusCode).toBe(400);

    const missing = await ctx.app.inject({
      method: 'GET',
      url: '/api/equipment/00000000-0000-4000-8000-000000000000',
    });
    expect(missing.statusCode).toBe(404);
  });

  it('performs full CRUD lifecycle (POST → GET → PATCH → PUT → DELETE)', async () => {
    // CREATE
    const createRes = await ctx.app.inject({
      method: 'POST',
      url: '/api/equipment',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        name: 'EyeROV TUNA-09',
        type: 'ROV',
        status: 'AVAILABLE',
        serial_number: 'ER-TUNA-009',
        notes: 'Fresh factory acceptance test',
      },
    });
    expect(createRes.statusCode).toBe(201);
    const created = createRes.json();
    expect(created.id).toBeTruthy();
    expect(created.name).toBe('EyeROV TUNA-09');
    expect(created.status).toBe('AVAILABLE');
    createdId = created.id;

    // GET single
    const getRes = await ctx.app.inject({
      method: 'GET',
      url: `/api/equipment/${createdId}`,
    });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.json().serial_number).toBe('ER-TUNA-009');

    // PATCH status
    const patchRes = await ctx.app.inject({
      method: 'PATCH',
      url: `/api/equipment/${createdId}`,
      headers: { authorization: `Bearer ${token}` },
      payload: { status: 'DEPLOYED' },
    });
    expect(patchRes.statusCode).toBe(200);
    expect(patchRes.json().status).toBe('DEPLOYED');
    expect(patchRes.json().name).toBe('EyeROV TUNA-09');

    // PUT replace
    const putRes = await ctx.app.inject({
      method: 'PUT',
      url: `/api/equipment/${createdId}`,
      headers: { authorization: `Bearer ${token}` },
      payload: {
        name: 'EyeROV TUNA-09A',
        type: 'ROV',
        status: 'MAINTENANCE',
        serial_number: 'ER-TUNA-009A',
        notes: 'Upgraded tether connector',
      },
    });
    expect(putRes.statusCode).toBe(200);
    expect(putRes.json().name).toBe('EyeROV TUNA-09A');
    expect(putRes.json().status).toBe('MAINTENANCE');

    // DELETE
    const delRes = await ctx.app.inject({
      method: 'DELETE',
      url: `/api/equipment/${createdId}`,
      headers: { authorization: `Bearer ${token}` },
    });
    expect(delRes.statusCode).toBe(200);
    expect(delRes.json().deleted).toBe(true);

    // Confirm deleted
    const afterDel = await ctx.app.inject({
      method: 'GET',
      url: `/api/equipment/${createdId}`,
    });
    expect(afterDel.statusCode).toBe(404);
  });
});
