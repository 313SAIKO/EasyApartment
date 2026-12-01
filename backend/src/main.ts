// backend/src/main.ts

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { readHttpConfig } from './config/http.config';
import { configureApp } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const http = readHttpConfig();
  configureApp(app, http);
  app.enableShutdownHooks();

  await app.listen(http.port, http.host);
  console.log(`EasyApartment API listening at ${await app.getUrl()}/api/v1`);
}
void bootstrap();
