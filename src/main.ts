import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { json } from 'express';
import { AppModule } from './app.module';
import { LoggerService } from './services/logger.service';
import { HttpExceptionFilter } from './filters/http-exception.filter';

async function bootstrap() {
  const logger = new LoggerService();

  const app = await NestFactory.create(AppModule, {
    logger,
  });

  // ── Global Prefix ──────────────────────────────────────────────────────
  app.setGlobalPrefix('api/v1');

  // ── Payload Size Limit ─────────────────────────────────────────────────
  // Caps incoming JSON bodies at 5 MB to prevent DoS via oversized payloads.
  app.use(json({ limit: '5mb' }));

  // ── CORS ───────────────────────────────────────────────────────────────
  // Allow browser-based consumers to call the API directly.
  app.enableCors();

  // ── Global Validation Pipe ─────────────────────────────────────────────
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  // ── Global Exception Filter ────────────────────────────────────────────
  app.useGlobalFilters(new HttpExceptionFilter());

  // ── Graceful Shutdown ──────────────────────────────────────────────────
  // Ensures Chrome processes are cleaned up on SIGTERM/SIGINT.
  app.enableShutdownHooks();

  // ── Start ──────────────────────────────────────────────────────────────
  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  logger.log(
    `Application is running on: http://localhost:${port}/api/v1`,
    'Bootstrap',
  );
}
bootstrap();
