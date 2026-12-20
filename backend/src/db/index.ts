import type { AppConfig } from '../config.js';
import { PostgresAdapter } from './postgres.js';
import { SqliteAdapter } from './sqlite.js';
import type { DbAdapter } from './types.js';

export function createDatabase(config: AppConfig): DbAdapter {
  if (config.DB_CLIENT === 'postgres') {
    if (!config.DATABASE_URL) {
      throw new Error('DATABASE_URL must be configured when DB_CLIENT=postgres');
    }
    return new PostgresAdapter(config.DATABASE_URL);
  }
  return new SqliteAdapter(config.SQLITE_PATH);
}

export type { DbAdapter } from './types.js';
