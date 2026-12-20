import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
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

interface SqliteStatement {
  get(...params: unknown[]): Record<string, unknown> | undefined;
  all(...params: unknown[]): Record<string, unknown>[];
  run(...params: unknown[]): { changes: number; lastInsertRowid: number | bigint };
}

interface SqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
  close(): void;
}

const require = createRequire(import.meta.url);

function loadDatabaseSync(): new (location: string) => SqliteDatabase {
  const mod = require('node:sqlite') as { DatabaseSync: new (location: string) => SqliteDatabase };
  return mod.DatabaseSync;
}

function mapEquipment(row: Record<string, unknown>): Equipment {
  return {
    id: String(row.id),
    name: String(row.name),
    type: String(row.type),
    status: String(row.status) as EquipmentStatus,
    serial_number: row.serial_number === null || row.serial_number === undefined ? null : String(row.serial_number),
    notes: row.notes === null || row.notes === undefined ? null : String(row.notes),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapUser(row: Record<string, unknown>): UserRecord {
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    role: String(row.role) as UserRole,
    password_hash: String(row.password_hash),
    created_at: String(row.created_at),
  };
}

/**
 * Zero-dependency SQLite adapter using Node 22+ built-in `node:sqlite`.
 * Intended for smooth local development and fast isolated test runs.
 * Production and Docker Compose use PostgresAdapter (`DB_CLIENT=postgres`).
 */
export class SqliteAdapter implements DbAdapter {
  readonly client = 'sqlite' as const;
  private db: SqliteDatabase;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      const resolved = path.resolve(dbPath);
      fs.mkdirSync(path.dirname(resolved), { recursive: true });
      const DatabaseSync = loadDatabaseSync();
      this.db = new DatabaseSync(resolved);
    } else {
      const DatabaseSync = loadDatabaseSync();
      this.db = new DatabaseSync(':memory:');
    }
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA foreign_keys = ON;');
  }

  async migrate(): Promise<void> {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'operator' CHECK (role IN ('admin', 'operator')),
        password_hash TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS equipment (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'AVAILABLE'
          CHECK (status IN ('AVAILABLE', 'DEPLOYED', 'MAINTENANCE', 'OFFLINE')),
        serial_number TEXT,
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_equipment_status ON equipment (status);
      CREATE INDEX IF NOT EXISTS idx_equipment_type ON equipment (type);
      CREATE INDEX IF NOT EXISTS idx_equipment_updated_at ON equipment (updated_at DESC);
    `);
  }

  async ping(): Promise<{ latencyMs: number }> {
    const start = performance.now();
    this.db.prepare('SELECT 1 AS ok').get();
    return { latencyMs: Math.round((performance.now() - start) * 100) / 100 };
  }

  async close(): Promise<void> {
    this.db.close();
  }

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const row = this.db
      .prepare('SELECT id, email, name, role, password_hash, created_at FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1')
      .get(email);
    return row ? mapUser(row) : null;
  }

  async findUserById(id: string): Promise<UserRecord | null> {
    const row = this.db
      .prepare('SELECT id, email, name, role, password_hash, created_at FROM users WHERE id = ? LIMIT 1')
      .get(id);
    return row ? mapUser(row) : null;
  }

  async createUser(input: CreateUserInput): Promise<UserRecord> {
    const now = new Date().toISOString();
    const email = input.email.toLowerCase();
    this.db
      .prepare(
        `INSERT INTO users (id, email, name, role, password_hash, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(input.id, email, input.name, input.role, input.password_hash, now);
    return {
      id: input.id,
      email,
      name: input.name,
      role: input.role,
      password_hash: input.password_hash,
      created_at: now,
    };
  }

  async listEquipment(filters?: EquipmentFilters): Promise<Equipment[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (filters?.search) {
      const pattern = `%${filters.search.toLowerCase()}%`;
      params.push(pattern, pattern, pattern, pattern);
      conditions.push(
        "(LOWER(name) LIKE ? OR LOWER(type) LIKE ? OR LOWER(COALESCE(serial_number, '')) LIKE ? OR LOWER(COALESCE(notes, '')) LIKE ?)"
      );
    }

    if (filters?.type) {
      params.push(filters.type.toLowerCase());
      conditions.push('LOWER(type) = ?');
    }

    if (filters?.status) {
      params.push(filters.status);
      conditions.push('status = ?');
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = this.db
      .prepare(
        `SELECT id, name, type, status, serial_number, notes, created_at, updated_at
         FROM equipment
         ${where}
         ORDER BY updated_at DESC, name ASC`
      )
      .all(...params);
    return rows.map(mapEquipment);
  }

  async getEquipmentById(id: string): Promise<Equipment | null> {
    const row = this.db
      .prepare(
        `SELECT id, name, type, status, serial_number, notes, created_at, updated_at
         FROM equipment
         WHERE id = ?
         LIMIT 1`
      )
      .get(id);
    return row ? mapEquipment(row) : null;
  }

  async createEquipment(input: CreateEquipmentInput): Promise<Equipment> {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO equipment (id, name, type, status, serial_number, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(input.id, input.name, input.type, input.status, input.serial_number, input.notes, now, now);
    return {
      id: input.id,
      name: input.name,
      type: input.type,
      status: input.status,
      serial_number: input.serial_number,
      notes: input.notes,
      created_at: now,
      updated_at: now,
    };
  }

  async updateEquipment(id: string, input: UpdateEquipmentInput): Promise<Equipment | null> {
    const existing = await this.getEquipmentById(id);
    if (!existing) return null;

    const now = new Date().toISOString();
    const sets: string[] = ['updated_at = ?'];
    const params: unknown[] = [now];

    if (input.name !== undefined) {
      sets.push('name = ?');
      params.push(input.name);
    }
    if (input.type !== undefined) {
      sets.push('type = ?');
      params.push(input.type);
    }
    if (input.status !== undefined) {
      sets.push('status = ?');
      params.push(input.status);
    }
    if (input.serial_number !== undefined) {
      sets.push('serial_number = ?');
      params.push(input.serial_number);
    }
    if (input.notes !== undefined) {
      sets.push('notes = ?');
      params.push(input.notes);
    }

    params.push(id);
    this.db
      .prepare(`UPDATE equipment SET ${sets.join(', ')} WHERE id = ?`)
      .run(...params);

    return this.getEquipmentById(id);
  }

  async deleteEquipment(id: string): Promise<Equipment | null> {
    const existing = await this.getEquipmentById(id);
    if (!existing) return null;
    this.db.prepare('DELETE FROM equipment WHERE id = ?').run(id);
    return existing;
  }

  async countEquipment(): Promise<number> {
    const row = this.db.prepare('SELECT COUNT(*) AS count FROM equipment').get();
    return Number(row?.count ?? 0);
  }

  async getEquipmentSummary(): Promise<EquipmentSummary> {
    const rows = this.db
      .prepare('SELECT status, COUNT(*) AS count FROM equipment GROUP BY status')
      .all();
    const summary: EquipmentSummary = {
      total: 0,
      AVAILABLE: 0,
      DEPLOYED: 0,
      MAINTENANCE: 0,
      OFFLINE: 0,
    };
    for (const row of rows) {
      const status = String(row.status) as EquipmentStatus;
      const n = Number(row.count);
      summary[status] = n;
      summary.total += n;
    }
    return summary;
  }
}
