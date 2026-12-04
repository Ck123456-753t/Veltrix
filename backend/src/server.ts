import { config } from './config/env.js';
import { buildApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './database/connection.js';
import { initializeModelRegistry } from './database/model-registry.js';

const app = await buildApp(config);

async function shutdown(signal: string) {
  app.log.info({ signal }, 'Shutting down VELTRIX API');

  try {
    await app.close();
    await disconnectDatabase();
    process.exit(0);
  } catch (error) {
    app.log.error(error, 'Shutdown failed');
    process.exit(1);
  }
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

try {
  if (config.MONGODB_URI) {
    await connectDatabase(config);
    const registry = await initializeModelRegistry();
    app.log.info({
      database: registry.database,
      modelCount: registry.modelCount,
      collectionsCreated: registry.collectionsCreated,
      indexesCreated: registry.indexesCreated
    }, 'VELTRIX MongoDB model registry initialized');
  } else {
    app.log.warn('MongoDB URI is not configured; database-backed operations are unavailable');
  }

  await app.listen({
    host: config.HOST,
    port: config.PORT
  });
} catch (error) {
  app.log.error(error, 'VELTRIX API failed to start');
  await disconnectDatabase();
  process.exit(1);
}
