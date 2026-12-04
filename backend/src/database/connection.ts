import mongoose from 'mongoose';
import type { AppConfig } from '../config/env.js';

let connectionPromise: Promise<typeof mongoose> | null = null;

export async function connectDatabase(appConfig: AppConfig): Promise<typeof mongoose> {
  if (!appConfig.MONGODB_URI) {
    throw new Error('MONGODB_URI is not configured');
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  const connectionOptions: NonNullable<Parameters<typeof mongoose.connect>[1]> = {
    dbName: appConfig.MONGODB_DB_NAME,
    autoIndex: appConfig.MONGODB_AUTO_INDEX,
    serverSelectionTimeoutMS: 10000,
    maxPoolSize: 20,
    minPoolSize: 1
  };

  connectionPromise = mongoose.connect(appConfig.MONGODB_URI, connectionOptions);

  try {
    await connectionPromise;
    return mongoose;
  } catch (error) {
    connectionPromise = null;
    throw error;
  }
}

export async function disconnectDatabase(): Promise<void> {
  connectionPromise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
