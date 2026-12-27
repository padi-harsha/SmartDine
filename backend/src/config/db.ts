import mongoose from 'mongoose';
import { env } from './env.js';

let memoryServer: { getUri: () => string; stop: () => Promise<boolean | void> } | null = null;
let activeMode: 'mongodb' | 'memory' = 'mongodb';
let lastConnectionError: string | null = null;
let externalTestDb = false;

export function getDbMode(): 'mongodb' | 'memory' {
  return activeMode;
}

export function getLastDbError(): string | null {
  return lastConnectionError;
}

function classifyMongoError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/querySrv|ENOTFOUND|EREFUSED/i.test(msg)) {
    return `MongoDB DNS/SRV lookup failed (${msg}). Verify your MONGODB_URI hostname and internet/DNS access.`;
  }
  if (/Authentication failed|bad auth/i.test(msg)) {
    return `MongoDB authentication failed. Verify database username/password in MONGODB_URI (URL-encode special characters).`;
  }
  if (/ETIMEDOUT|ECONNREFUSED|Server selection timed out/i.test(msg)) {
    return `Could not reach MongoDB server (${msg}). If using MongoDB Atlas, ensure your current IP is added under Network Access, or start local mongod.`;
  }
  return `MongoDB connection error: ${msg}`;
}

export async function connectDatabase(): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    return;
  }

  // Tests may target a real MongoDB (or compatible server) instead of downloading an in-memory binary.
  // The database name MUST end with "_test": it is dropped when the suite finishes.
  const testUri = process.env.MONGODB_TEST_URI;
  if (env.NODE_ENV === 'test' && testUri) {
    await mongoose.connect(testUri);
    if (!mongoose.connection.name.endsWith('_test')) {
      await mongoose.disconnect();
      throw new Error('MONGODB_TEST_URI must point to a database whose name ends with "_test".');
    }
    externalTestDb = true;
    activeMode = 'mongodb';
    lastConnectionError = null;
    return;
  }

  // In-memory MongoDB is strictly restricted to explicit test runs or explicit USE_IN_MEMORY_DB=true
  if (env.USE_IN_MEMORY_DB || env.NODE_ENV === 'test') {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const ms = await MongoMemoryServer.create();
    memoryServer = ms;
    await mongoose.connect(ms.getUri());
    activeMode = 'memory';
    lastConnectionError = null;
    console.info('[DB] Connected to explicit in-memory MongoDB (testing mode)');
    return;
  }

  if (!env.MONGODB_URI || env.MONGODB_URI.includes('<user>') || env.MONGODB_URI.includes('<password>')) {
    const reason =
      'MONGODB_URI is missing or still contains placeholder <user>/<password> values. Configure a real MongoDB Atlas or local MongoDB URI in backend/.env.';
    lastConnectionError = reason;
    throw new Error(reason);
  }

  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 8000,
    });
    activeMode = 'mongodb';
    lastConnectionError = null;
    console.info(
      `[DB] Connected to persistent MongoDB (${mongoose.connection.name} @ ${mongoose.connection.host})`
    );
  } catch (err) {
    const diagnostic = classifyMongoError(err);
    lastConnectionError = diagnostic;
    console.error(`[DB] ${diagnostic}`);
    throw new Error(diagnostic);
  }
}

export async function getDatabaseDiagnostics(): Promise<{
  connected: boolean;
  state: string;
  stateCode: number;
  mode: 'mongodb' | 'memory';
  dbName: string | null;
  host: string | null;
  latencyMs: number | null;
  lastError: string | null;
}> {
  const states: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  const code = mongoose.connection.readyState;
  let latencyMs: number | null = null;

  if (code === 1 && mongoose.connection.db) {
    const start = Date.now();
    try {
      await mongoose.connection.db.admin().ping();
      latencyMs = Date.now() - start;
    } catch (err) {
      lastConnectionError = classifyMongoError(err);
    }
  }

  return {
    connected: code === 1,
    state: states[code] || 'unknown',
    stateCode: code,
    mode: activeMode,
    dbName: code === 1 ? mongoose.connection.name : null,
    host: code === 1 ? mongoose.connection.host : null,
    latencyMs,
    lastError: lastConnectionError,
  };
}

export async function disconnectDatabase(): Promise<void> {
  if (externalTestDb && mongoose.connection.readyState === 1 && mongoose.connection.name.endsWith('_test')) {
    await mongoose.connection.dropDatabase();
    externalTestDb = false;
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
