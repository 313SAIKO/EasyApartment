import { afterEach, describe, expect, it } from '@jest/globals';
import { Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { Express } from 'express';
import { configureApp, readTrustProxy } from './app.setup';

@Module({})
class EmptyModule {}

describe('readTrustProxy', () => {
  it.each([
    [undefined, undefined],
    ['', undefined],
    ['1', 1],
    ['2', 2],
  ])('reads %p as %p', (value, hops) => {
    expect(readTrustProxy(value)).toBe(hops);
  });

  it.each(['0', 'true', '1.5', '-1', '11'])('rejects %p', (value) => {
    expect(() => readTrustProxy(value)).toThrow('TRUST_PROXY');
  });
});

describe('configureApp', () => {
  const saved = process.env.TRUST_PROXY;
  afterEach(() => {
    if (saved === undefined) delete process.env.TRUST_PROXY;
    else process.env.TRUST_PROXY = saved;
  });

  const trustProxy = async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [EmptyModule],
    }).compile();
    const app = configureApp(moduleRef.createNestApplication());
    const value = (app.getHttpAdapter().getInstance() as Express).get(
      'trust proxy',
    ) as unknown;
    await app.close();
    return value;
  };

  it('ignores X-Forwarded-For unless a proxy count is configured', async () => {
    delete process.env.TRUST_PROXY;
    expect(await trustProxy()).toBe(false);
    process.env.TRUST_PROXY = '1';
    expect(await trustProxy()).toBe(1);
  });
});
