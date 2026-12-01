import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BadRequestException } from '@nestjs/common';
import { UploadService } from '../upload/upload.service';
import { requestContext } from './request-context';
import { SecurityLog, type SecurityEvent } from './security-log.service';

describe('SecurityLog', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  const capture = () => {
    const log = new SecurityLog();
    const events: SecurityEvent[] = [];
    log.sink = (line) => events.push(JSON.parse(line) as SecurityEvent);
    return { log, events };
  };

  it('writes one JSON event with the request context', () => {
    const { log, events } = capture();
    requestContext.run(
      {
        requestId: 'r-1',
        ip: '203.0.113.7',
        method: 'POST',
        path: '/api/v1/auth/signin',
      },
      () => log.record('auth.login.failure', 'failure', { reason: 'x' }),
    );
    expect(events).toEqual([
      expect.objectContaining({
        log_type: 'security',
        event: 'auth.login.failure',
        outcome: 'failure',
        severity: 'low',
        request_id: 'r-1',
        source_ip: '203.0.113.7',
        path: '/api/v1/auth/signin',
        reason: 'x',
      }),
    ]);
    expect(Date.parse(events[0].timestamp)).not.toBeNaN();
  });

  it('hashes emails with a server key, so the hash is stable but not a plain SHA-256', () => {
    process.env.SECURITY_LOG_KEY = 'test-key-a';
    const a = new SecurityLog();
    expect(a.emailHash(' Tenant@Example.test ')).toBe(
      a.emailHash('tenant@example.test'),
    );
    expect(a.emailHash('tenant@example.test')).toMatch(/^[0-9a-f]{16}$/);
    process.env.SECURITY_LOG_KEY = 'test-key-b';
    expect(new SecurityLog().emailHash('tenant@example.test')).not.toBe(
      a.emailHash('tenant@example.test'),
    );
  });

  it('also appends events to SECURITY_LOG_FILE when it is set', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'security-log-'));
    const file = join(dir, 'security.log');
    process.env.NODE_ENV = 'production';
    process.env.SECURITY_LOG_FILE = file;
    const write = jest
      .spyOn(process.stdout, 'write')
      .mockImplementation(() => true);
    try {
      new SecurityLog().record('auth.logout', 'success', { user_id: 'u-1' });
      await new Promise((resolve) => setTimeout(resolve, 50));
      const line = JSON.parse(
        readFileSync(file, 'utf8').trim(),
      ) as SecurityEvent;
      expect(line).toMatchObject({ event: 'auth.logout', user_id: 'u-1' });
      expect(write).toHaveBeenCalledTimes(1);
    } finally {
      write.mockRestore();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('never lets a failing sink break the request', () => {
    const log = new SecurityLog();
    log.sink = () => {
      throw new Error('disk full');
    };
    expect(() => log.record('auth.logout', 'success')).not.toThrow();
  });

  it('records rejected uploads with the reason', () => {
    const { log, events } = capture();
    const uploads = new UploadService(log);
    const html = Buffer.from('<html><script>alert(1)</script></html>');
    expect(() =>
      uploads.assertImage({
        buffer: html,
        size: html.length,
        mimetype: 'image/png',
      } as Express.Multer.File),
    ).toThrow(BadRequestException);
    expect(events).toEqual([
      expect.objectContaining({
        event: 'upload.rejected',
        reason: 'not_an_image',
        severity: 'medium',
      }),
    ]);
  });
});
