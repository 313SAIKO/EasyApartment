import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { Controller, Get, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import type { App } from 'supertest/types';
import { PrismaService } from '../database/prisma.service';
import { readHttpConfig } from '../config/http.config';
import { HealthModule } from './health.module';

@Controller('limited')
class LimitedController {
  @Get()
  check() {
    return { status: 'ok' };
  }
}

describe('Deployment readiness endpoint', () => {
  let app: INestApplication;
  const query = jest.fn<() => Promise<unknown>>();
  const frontendOrigin = 'https://apartment.example.test';

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        HealthModule,
        ThrottlerModule.forRoot([{ ttl: 60_000, limit: 1 }]),
      ],
      controllers: [LimitedController],
      providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
    })
      .overrideProvider(PrismaService)
      .useValue({ $queryRaw: query })
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.enableCors(readHttpConfig({ CORS_ORIGINS: frontendOrigin }).cors);
    await app.init();
  });

  beforeEach(() => {
    query.mockReset().mockResolvedValue([{ '?column?': 1 }]);
  });

  afterAll(async () => {
    await app?.close();
  });

  it('checks the database without requiring a session and prevents cached readiness', async () => {
    await request(app.getHttpServer() as App)
      .get('/api/v1/health')
      .expect(200)
      .expect('Cache-Control', 'no-store')
      .expect({ status: 'ok' });
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('returns a generic 503 when the database cannot be queried', async () => {
    query.mockRejectedValue(new Error('Private database failure details'));
    const response = await request(app.getHttpServer() as App)
      .get('/api/v1/health')
      .expect(503);
    expect(response.body).toEqual({
      statusCode: 503,
      message: 'Service unavailable',
      error: 'Service Unavailable',
    });
    expect(response.text).not.toContain('Private database failure');
  });

  it('exempts readiness probes while retaining rate limits on other routes', async () => {
    for (let count = 0; count < 3; count++) {
      await request(app.getHttpServer() as App)
        .get('/api/v1/health')
        .expect(200);
    }
    await request(app.getHttpServer() as App)
      .get('/api/v1/limited')
      .expect(200);
    await request(app.getHttpServer() as App)
      .get('/api/v1/limited')
      .expect(429);
  });

  it('permits the configured frontend preflight with authentication headers', async () => {
    await request(app.getHttpServer() as App)
      .options('/api/v1/health')
      .set('Origin', frontendOrigin)
      .set('Access-Control-Request-Method', 'GET')
      .set('Access-Control-Request-Headers', 'Authorization,Content-Type')
      .expect(204)
      .expect('Access-Control-Allow-Origin', frontendOrigin)
      .expect('Access-Control-Allow-Credentials', 'true')
      .expect(
        'Access-Control-Allow-Headers',
        'Content-Type, Accept, Authorization, X-Requested-With',
      );
  });

  it.each([
    'https://apartment.example.test.evil.invalid',
    'http://apartment.example.test',
    'https://apartment.example.test:8443',
  ])('does not grant CORS access to another origin: %s', async (origin) => {
    const response = await request(app.getHttpServer() as App)
      .options('/api/v1/health')
      .set('Origin', origin)
      .set('Access-Control-Request-Method', 'GET')
      .expect(204);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
