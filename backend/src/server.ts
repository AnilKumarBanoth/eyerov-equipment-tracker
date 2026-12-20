import { loadConfig } from './config.js';
import { createDatabase } from './db/index.js';
import { seedDatabase } from './db/seed.js';
import { buildApp } from './app.js';

async function main(): Promise<void> {
  const config = loadConfig();

  if (
    config.NODE_ENV === 'production' &&
    config.JWT_SECRET.startsWith('dev-insecure-')
  ) {
    console.warn(
      '[security] Using default development JWT_SECRET in production mode. Set a strong JWT_SECRET in your .env file!'
    );
  }

  const db = createDatabase(config);
  await db.migrate();

  if (config.AUTO_SEED) {
    const seeded = await seedDatabase(db, config);
    if (seeded.demoUserCreated || seeded.equipmentInserted > 0) {
      console.log(
        `[seed] Database initialized (${db.client}): demoUserCreated=${seeded.demoUserCreated}, equipmentInserted=${seeded.equipmentInserted}`
      );
    }
  }

  const ctx = await buildApp(config, db);
  ctx.attachWebSocket();

  await ctx.app.listen({
    host: config.HOST,
    port: config.PORT,
  });

  console.log(
    `[server] EyeROV Equipment Tracker API listening on http://${config.HOST}:${config.PORT} (db=${db.client}, ws=/ws)`
  );

  const shutdown = async (signal: string) => {
    console.log(`[server] Received ${signal}, shutting down gracefully...`);
    try {
      await ctx.getWsHub()?.close();
      await ctx.app.close();
      await db.close();
      process.exit(0);
    } catch (err) {
      console.error('[server] Error during shutdown:', err);
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('[server] Fatal startup error:', err);
  process.exit(1);
});
