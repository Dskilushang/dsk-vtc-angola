import 'dotenv/config';
import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.use(helmet());

  // CORS restreint : liste d'origines autorisées dans CORS_ORIGINS (séparées par des virgules).
  const origins = (process.env.CORS_ORIGINS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  app.enableCors({ origin: origins.length > 0 ? origins : false });

  // Validation stricte des entrées (CCT §6.2).
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );

  await app.listen(Number(process.env.PORT || 3000), '0.0.0.0');
}

bootstrap().catch((err) => {
  console.error('Échec du démarrage :', err);
  process.exit(1);
});
