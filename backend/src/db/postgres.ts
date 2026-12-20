import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import type {
  Equipment,
  EquipmentFilters,
  EquipmentStatus,
  EquipmentSummary,
  UserRecord,
  UserRole,
} from '../types.js';
import type {
  CreateEquipmentInput,
  CreateUserInput,
  DbAdapter,
  UpdateEquipmentInput,
} from './types.js';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface PgEquipmentRow {
  id: string;
  name: string;
  type: string;
  status: EquipmentStatus;
  serial_number: string | null;
  notes: string | null;
  created_at: Date | string;
  updated_at: Date | string;
}

interface PgUserRow {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  password_hash: string;
  created_at: Date | string;
}

function toIso(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function mapEquipment(row: PgEquipmentRow): Equipment {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    status: row.status,
    serial_number: row.serial_number,
    notes: row.notes,
    created_at: toIso(row.created_at),
    updated_at: toIso(row.updated_at),
  };
}

function mapUser(row: PgUserRow): UserRecord {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    password_hash: row.password_hash,
    created_at: toIso(row.created_at),
  };
}

export class PostgresAdapter implements DbAdapter {
  readonly client = 'postgres' as const;
  private pool: pg.Pool;

  constructor(databaseUrl: string) {
    this.pool = new Pool({
      connectionString: databaseUrl,
      max: 15,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }

  async migrate(): Promise<void> {
    const schemaPath = path.join(__dirname, 'schema.sql');
    const sql = fs.readFileSync(schemaPath, 'utf-8');
    await this.pool.query(sql);
  }

  async ping(): Promise<{ latencyMs: number }> {
    const start = performance.now();
    await this.pool.query('SELECT 1');
    return { latencyMs: Math.round((performance.now() - start) * 100) / 100 };
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const res = await this.pool.query<PgUserRow>(
      'SELECT id, email, name, role, password_hash, created_at FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [email]
    );
    return res.rows[0] ? mapUser(res.rows[0]) : null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const res = await this.pool.query<PgUserRow>(
      'SELECT id, email, name, role, password_hash, created_at FROM users WHERE id = $1 LIMIT 1',
      [id]
    );
    return res.rows[0] ? mapUser(res.rows[0]) : null;
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const res = await this.pool.query<PgUserRow>(
      `INSERT INTO users (id, email, name, role, password_hash)
       VALUES ($1, LOWER($2), $3, $4, $5)
       RETURNING id, email, name, role, password_hash, created_at`,
      [input.id, input.email, input.name, input.role, input.password_hash]
    );
    return mapUser(res.rows[0]);
  }

  async listEquipment(filters?: EquipmentFilters): Promise<Equipment[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters?.search) {
      params.push(`%${filters.search}%`);
      const idx = params.length;
      conditions.push(
        `(name ILIKE $${idx} OR type ILIKE $${idx} OR COALESCE(serial_number, '') ILIKE $${idx} OR COALESCE(notes, '') ILIKE $${idx})`
      );
    }

    if (filters?.type) {
      params.push(filters.type);
      conditions.push(`LOWER(type) = LOWER($${params.length})`);
    }

    if (filters?.status) {
      params.push(filters.status);
      conditions.push(`status = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await this.pool.query<PgEquipmentRow>(
      `SELECT id, name, type, status, serial_number, notes, created_at, updated_at
       FROM equipment
       ${where}
       ORDER BY updated_at DESC, name ASC`,
      params
    );
    return res.rows.map(mapEquipment);
  }

  async getEquipmentById(id: string): Promise<Equipment | null> {
    const res = await this.pool.query<PgEquipmentRow>(
      `SELECT id, name, type, status, serial_number, notes, created_at, updated_at
       FROM equipment
       WHERE id = $1
       LIMIT 1`,
      [id]
    );
    return res.rows[0] ? mapEquipment(res.rows[0]) : null;
  }

  async createEquipment(input: CreateEquipmentInput): Promise<Equipment> {
    const res = await this.pool.query<PgEquipmentRow>(
      `INSERT INTO equipment (id, name, type, status, serial_number, notes)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, name, type, status, serial_number, notes, created_at, updated_at`,
      [input.id, input.name, input.type, input.status, input.serial_number, input.notes]
    );
    return mapEquipment(res.rows[0]);
  }

  async updateEquipment(id: string, input: UpdateEquipmentInput): Promise<Equipment | null> {
    const sets: string[] = ['updated_at = NOW()'];
    const params: unknown[] = [];

    if (input.name !== undefined) {
      params.push(input.name);
      sets.push(`name = $${params.length}`);
    }
    if (input.type !== undefined) {
      params.push(input.type);
      sets.push(`type = $${params.length}`);
    }
    if (input.status !== undefined) {
      params.push(input.status);
      sets.push(`status = $${params.length}`);
    }
    if (input.serial_number !== undefined) {
      params.push(input.serial_number);
      sets.push(`serial_number = $${params.length}`);
    }
    if (input.notes !== undefined) {
      params.push(input.notes);
      sets.push(`notes = $${params.length}`);
    }

    params.push(id);
    const res = await this.pool.query<PgEquipmentRow>(
      `UPDATE equipment
       SET ${sets.join(', ')}
       WHERE id = $${params.length}
       RETURNING id, name, type, status, serial_number, notes, created_at, updated_at`,
      params
    );
    return res.rows[0] ? mapEquipment(res.rows[0]) : null;
  }

  async deleteEquipment(id: string): Promise<Equipment | null> {
    const res = await this.pool.query<PgEquipmentRow>(
      `DELETE FROM equipment
       WHERE id = $1
       RETURNING id, name, type, status, serial_number, notes, created_at, updated_at`,
      [id]
    );
    return res.rows[0] ? mapEquipment(res.rows[0]) : null;
  }

  async countEquipment(): Promise<number> {
    const res = await this.pool.query<{ count: string }>('SELECT COUNT(*)::text AS count FROM equipment');
    return Number(res.rows[0]?.count ?? 0);
  }

  async getEquipmentSummary(): Promise<EquipmentSummary> {
    const res = await this.pool.query<{ status: EquipmentStatus; count: string }>(
      'SELECT status, COUNT(*)::text AS count FROM equipment GROUP BY status'
    );
    const summary: EquipmentSummary = {
      total: 0,
      AVAILABLE: 0,
      DEPLOYED: 0,
      MAINTENANCE: 0,
      OFFLINE: 0,
    };
    for (const row of res.rows) {
      const n = Number(row.count);
      summary[row.status] = n;
      summary.total += n;
    }
    return summary;
  }
}
