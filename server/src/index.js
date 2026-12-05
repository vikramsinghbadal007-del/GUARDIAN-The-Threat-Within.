import 'dotenv/config';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { startBackgroundSchedulers, stopBackgroundSchedulers } from './services/escalationService.js';

const PORT = Number(process.env.PORT || 5000);

async function bootstrap() {
  await connectDB();
  const app = createApp();
  startBackgroundSchedulers();

  const server = app.listen(PORT, () => {
    console.log(`[GUARDIAN] Server running on http://localhost:${PORT}`);
  });

  const shutdown = async () => {
    console.log('[GUARDIAN] Shutting down gracefully...');
    stopBackgroundSchedulers();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[GUARDIAN] Fatal startup error:', err);
  process.exit(1);
});
