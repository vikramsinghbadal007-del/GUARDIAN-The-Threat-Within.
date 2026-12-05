import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let memoryServer = null;
let dbConnectionMode = 'unconnected';

export function getDbConnectionInfo() {
  return {
    mode: dbConnectionMode,
    readyState: mongoose.connection.readyState,
    name: mongoose.connection.name || null,
    host: mongoose.connection.host || null,
  };
}

export async function connectDB() {
  const configuredUri = process.env.MONGODB_URI;
  const useEmbeddedFallback = process.env.USE_EMBEDDED_MONGO === 'true';

  if (configuredUri) {
    try {
      await mongoose.connect(configuredUri, {
        serverSelectionTimeoutMS: 3000,
      });
      dbConnectionMode = 'external_mongodb';
      console.log(`[DB] Connected to MongoDB: ${mongoose.connection.host}/${mongoose.connection.name}`);
      return mongoose.connection;
    } catch (err) {
      if (!useEmbeddedFallback) {
        console.error('[DB] Failed to connect to configured MONGODB_URI:', err.message);
        throw err;
      }
      console.warn(`[DB] External MongoDB unreachable (${err.message}). Starting persistent embedded MongoDB...`);
    }
  }

  if (useEmbeddedFallback || !configuredUri) {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const dbPath = path.resolve(__dirname, '../../data/mongodb');
    fs.mkdirSync(dbPath, { recursive: true });

    memoryServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'guardian',
        dbPath,
        storageEngine: 'wiredTiger',
      },
    });
    const uri = memoryServer.getUri('guardian');
    await mongoose.connect(uri, { dbName: 'guardian' });
    dbConnectionMode = 'embedded_persistent_mongodb';
    console.log(`[DB] Connected to persistent embedded MongoDB at ${dbPath}`);
    return mongoose.connection;
  }

  throw new Error('No MongoDB connection configuration available.');
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
