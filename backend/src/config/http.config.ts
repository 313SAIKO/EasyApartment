import { isIP } from 'node:net';

type HttpEnvironment = {
  CORS_ORIGINS?: string;
  HOST?: string;
  PORT?: string;
};

export function readHttpConfig(
  environment: HttpEnvironment = {
    CORS_ORIGINS: process.env.CORS_ORIGINS,
    HOST: process.env.HOST,
    PORT: process.env.PORT,
  },
) {
  const originValues =
    environment.CORS_ORIGINS === undefined
      ? ['http://localhost:3001', 'http://127.0.0.1:3001']
      : environment.CORS_ORIGINS.split(',').map((value) => value.trim());
  const origins = originValues.map((value) => {
    try {
      const url = new URL(value);
      if (
        !/^https?:\/\//i.test(value) ||
        !['http:', 'https:'].includes(url.protocol) ||
        value.includes('*') ||
        value.includes('\\') ||
        value.includes('?') ||
        value.includes('#') ||
        url.username ||
        url.password ||
        url.pathname !== '/' ||
        url.search ||
        url.hash
      ) {
        throw new Error('Invalid origin');
      }
      return url.origin;
    } catch {
      throw new Error(
        'CORS_ORIGINS must be comma-separated HTTP(S) origins without credentials, paths, queries, fragments, or wildcards',
      );
    }
  });

  const rawPort = environment.PORT ?? '3000';
  const port = Number(rawPort);
  if (!/^\d+$/.test(rawPort) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }
  const host = environment.HOST?.trim() ?? '0.0.0.0';
  const hostname =
    host.length <= 253 &&
    host
      .split('.')
      .every((label) =>
        /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(label),
      );
  if (!host || (isIP(host) === 0 && !hostname)) {
    throw new Error('HOST must be an IP address or hostname without a port');
  }

  return {
    host,
    port,
    cors: {
      origin: [...new Set(origins)],
      methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
      credentials: true,
      allowedHeaders: 'Content-Type, Accept, Authorization, X-Requested-With',
    },
  };
}
