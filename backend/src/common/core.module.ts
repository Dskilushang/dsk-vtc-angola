import { Global, Module } from '@nestjs/common';
import { Pool } from 'pg';
import Redis from 'ioredis';
import { requiredEnv } from './env';

/**
 * Connexions partagées (PostgreSQL et Redis), disponibles dans tous les modules.
 * Aucun identifiant par défaut : les variables doivent être fournies.
 */
@Global()
@Module({
  providers: [
    {
      provide: 'PG_POOL',
      useFactory: () =>
        new Pool({
          host: process.env.DB_HOST || 'localhost',
          port: Number(process.env.DB_PORT || 5432),
          user: requiredEnv('DB_USER'),
          password: requiredEnv('DB_PASSWORD'),
          database: requiredEnv('DB_NAME'),
        }),
    },
    {
      provide: 'REDIS_CLIENT',
      useFactory: () =>
        new Redis({
          host: process.env.REDIS_HOST || 'localhost',
          port: Number(process.env.REDIS_PORT || 6379),
          password: requiredEnv('REDIS_PASSWORD'),
        }),
    },
  ],
  exports: ['PG_POOL', 'REDIS_CLIENT'],
})
export class CoreModule {}
