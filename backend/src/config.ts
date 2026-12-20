import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  HOST: z.string().default('0.0.0.0'),
  CORS_ORIGIN: z.string().default('http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000'),
  DB_CLIENT: z.enum(['postgres', 'sqlite']).default('sqlite'),
  DATABASE_URL: z.string().optional(),
  SQLITE_PATH: z.string().default('./data/eyerov.db'),
  JWT_SECRET: z.string().min(16).default('dev-insecure-change-me-eyerov-mission-control-secret-2026'),
  JWT_EXPIRES_IN: z.string().default('24h'),
  WS_REQUIRE_AUTH: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  AUTO_SEED: z
    .string()
    .optional()
    .transform((v) => v === undefined || v === '' || v === 'true' || v === '1'),
  DEMO_USER_EMAIL: z.string().email().default('operator@eyerov.local'),
  DEMO_USER_PASSWORD: z.string().min(6).default('EyeROV@2026'),
  DEMO_USER_NAME: z.string().min(1).default('Arjun Nair'),
});

export type AppConfig = z.infer<typeof envSchema>;

export function loadConfig(overrides?: Partial<Record<string, string>>): AppConfig {
  const raw = { ...process.env, ...overrides };

  // Infer postgres when DATABASE_URL is explicitly set and DB_CLIENT is omitted
  if (!raw.DB_CLIENT && raw.DATABASE_URL) {
    raw.DB_CLIENT = 'postgres';
  }

  const parsed = envSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const cfg = parsed.data;
  if (cfg.DB_CLIENT === 'postgres' && !cfg.DATABASE_URL) {
    throw new Error('DATABASE_URL is required when DB_CLIENT=postgres');
  }

  return cfg;
}

export function parseCorsOrigins(value: string): string[] | boolean {
  const trimmed = value.trim();
  if (trimmed === '*') return true;
  return trimmed
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}
