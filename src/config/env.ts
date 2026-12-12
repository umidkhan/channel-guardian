import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  BOT_TOKEN: z.string().min(1, 'BOT_TOKEN is required'),
  CHANNEL_ID: z.coerce.number().int(),
  CHANNEL_TITLE: z.string().default('Private channel'),
  MONGODB_URI: z.string().min(1, 'MONGODB_URI is required'),
  ADMIN_IDS: z.string().min(1, 'At least one ADMIN_IDS value is required'),
  WEBHOOK_DOMAIN: z.string().min(1, 'WEBHOOK_DOMAIN is required (without https://)'),
  WEBHOOK_SECRET: z.string().min(32, 'WEBHOOK_SECRET must be at least 32 characters'),
  WEBHOOK_PATH: z.string().startsWith('/').default('/telegram/webhook'),
  PORT: z.coerce.number().int().positive().default(10000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development')
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

const adminIds = [...new Set(
  parsed.data.ADMIN_IDS.split(',')
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => Number(value))
)];

if (adminIds.length === 0 || adminIds.some((id) => !Number.isSafeInteger(id) || id <= 0)) {
  throw new Error('ADMIN_IDS must contain positive numeric Telegram user IDs.');
}

export const env = {
  ...parsed.data,
  ADMIN_IDS: adminIds
};
