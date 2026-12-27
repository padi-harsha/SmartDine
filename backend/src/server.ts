import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { seedIfEmpty } from './scripts/seedData.js';
import { initSocketServer } from './sockets/socketServer.js';

async function bootstrap(): Promise<void> {
  await connectDatabase();
  if (env.NODE_ENV === 'development') {
    await seedIfEmpty();
  }

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);

  httpServer.listen(env.PORT, () => {
    console.info(`[SmartDine API] Listening on http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('[SmartDine API] Failed to start:', err);
  process.exit(1);
});
