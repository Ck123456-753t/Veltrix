import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  HOST: z.string().default('127.0.0.1'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5001),
  MONGODB_URI: z.string().default(''),
  MONGODB_DB_NAME: z.string().default('veltrix'),
  APP_ORIGINS: z.string().default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  MONGODB_AUTO_INDEX: z.string().default('false').transform(value => value === 'true'),
  VERIFICATION_DELIVERY_ENCRYPTION_KEY: z.string().default('')
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  throw new Error('Environment configuration is invalid');
}

export const config = Object.freeze({
  ...parsed.data,
  APP_ORIGINS: parsed.data.APP_ORIGINS.split(',').map(origin => origin.trim()).filter(Boolean)
});

export type AppConfig = typeof config;
