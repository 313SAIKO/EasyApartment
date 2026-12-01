import { describe, expect, it } from '@jest/globals';
import { readHttpConfig } from './http.config';

describe('HTTP deployment configuration', () => {
  it('allows both local frontend origins by default', () => {
    expect(readHttpConfig({})).toEqual({
      host: '0.0.0.0',
      port: 3000,
      cors: {
        origin: ['http://localhost:3001', 'http://127.0.0.1:3001'],
        credentials: true,
        methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
        allowedHeaders: 'Content-Type, Accept, Authorization, X-Requested-With',
      },
    });
  });

  it('uses the explicit deployment origins, host and provider port', () => {
    const config = readHttpConfig({
      CORS_ORIGINS:
        ' https://apartment.example.test/, https://admin.example.test:8443, https://apartment.example.test ',
      HOST: '::',
      PORT: '10000',
    });
    expect(config.cors.origin).toEqual([
      'https://apartment.example.test',
      'https://admin.example.test:8443',
    ]);
    expect(config.host).toBe('::');
    expect(config.port).toBe(10000);
  });

  it.each([
    '',
    '*',
    'https://*.example.test',
    'apartment.example.test',
    'file:///tmp/site',
    'https://user:password@example.test',
    'https://example.test/path',
    'https://example.test?preview=true',
    'https://example.test#preview',
    'https://example.test?',
    'https://example.test#',
    'https:\\example.test',
    'https://example.test,',
    'null',
  ])('rejects an unsafe or ambiguous origin list: %s', (origins) => {
    expect(() => readHttpConfig({ CORS_ORIGINS: origins })).toThrow(
      'CORS_ORIGINS must be comma-separated HTTP(S) origins',
    );
  });

  it.each(['', '0', '65536', '-1', '3000.5', 'not-a-port'])(
    'rejects invalid PORT %s',
    (port) => {
      expect(() => readHttpConfig({ PORT: port })).toThrow('PORT must be');
    },
  );

  it.each([
    '',
    'https://api.example.test',
    'localhost:3000',
    'local host',
    'host..invalid',
    '-host.invalid',
  ])('rejects invalid HOST %s', (host) => {
    expect(() => readHttpConfig({ HOST: host })).toThrow('HOST must be');
  });
});
