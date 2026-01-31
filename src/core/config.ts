import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.string().default('3000'),
    DATABASE_URL: z.string(),
    REDIS_URL: z.string(),
    JWT_ACCESS_SECRET: z.string(),
    JWT_REFRESH_SECRET: z.string(),
});

const envVars = envSchema.safeParse(process.env);

if (!envVars.success) {
    console.error("❌ Invalid environment variables:", envVars.error.format());
    process.exit(1);
}

export const config = {
    env: envVars.data.NODE_ENV,
    port: parseInt(envVars.data.PORT, 10),
    db: {
        url: envVars.data.DATABASE_URL,
    },
    redis: {
        url: envVars.data.REDIS_URL,
    },
    jwt: {
        accessSecret: envVars.data.JWT_ACCESS_SECRET,
        refreshSecret: envVars.data.JWT_REFRESH_SECRET,
    }
};
