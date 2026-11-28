// backend/src/main.ts

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common/pipes/validation.pipe';
import { readHttpConfig } from './config/http.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const http = readHttpConfig();
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.enableCors(http.cors);

  await app.listen(http.port, http.host);
  console.log(`EasyApartment API listening at ${await app.getUrl()}/api/v1`);
}
void bootstrap();
