import { INestApplication, ValidationPipe } from '@nestjs/common';
import type { Express as ExpressApp } from 'express';
import helmet from 'helmet';
import { refreshCookieOptions } from './auth/refresh-cookie';
import { readHttpConfig } from './config/http.config';

/**
 * Number of reverse proxies in front of the API (TRUST_PROXY). Behind a proxy,
 * every request comes from the proxy's address unless Express reads the
 * client address from X-Forwarded-For, and rate limits would then be shared
 * by all users. Leave it unset without a proxy, or clients could forge it.
 */
export function readTrustProxy(value = process.env.TRUST_PROXY) {
  if (value === undefined || value.trim() === '') return undefined;
  const hops = Number(value);
  if (!Number.isInteger(hops) || hops < 1 || hops > 10) {
    throw new Error('TRUST_PROXY must be the number of proxies, from 1 to 10');
  }
  return hops;
}

/** Shared by main.ts and the integration tests so both run the same stack. */
export function configureApp(app: INestApplication, http = readHttpConfig()) {
  const hops = readTrustProxy();
  if (hops)
    (app.getHttpAdapter().getInstance() as ExpressApp).set('trust proxy', hops);
  // Fail at startup, not at the first sign-in, if the cookie settings are invalid.
  refreshCookieOptions();
  app.setGlobalPrefix('api/v1');
  // JSON API defaults: nosniff, frame denial, HSTS, no-referrer and a CSP
  // that blocks any HTML or script a response might be rendered as.
  app.use(helmet());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );
  app.enableCors(http.cors);
  return app;
}
