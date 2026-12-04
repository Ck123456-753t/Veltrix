import 'dotenv/config';
import { connectVolume04TestDatabase } from './volume04-test-database.mjs';
import mongoose from 'mongoose';

try {
  const { databaseName } = await connectVolume04TestDatabase();
  console.info(`Volume 04 test preflight verified isolated database: ${databaseName}`);
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Volume 04 database configuration is invalid.');
  process.exitCode = 1;
} finally {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect().catch(() => {});
}