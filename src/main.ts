import 'dotenv/config';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { hostname } from 'node:os';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.use(
    (_request: IncomingMessage, response: ServerResponse, next: () => void) => {
      response.setHeader('X-Wallet-Replica', hostname());
      next();
    },
  );
  await app.listen(process.env.PORT ?? 3000);
}

await bootstrap();
