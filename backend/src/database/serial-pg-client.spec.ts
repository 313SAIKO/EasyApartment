import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { Client } from 'pg';
import { SerialPgClient } from './serial-pg-client';

describe('SerialPgClient', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('sends promise queries one at a time in call order', async () => {
    let active = 0;
    let maxActive = 0;
    const sent: string[] = [];
    jest.spyOn(Client.prototype, 'query').mockImplementation((async (
      query: string,
    ) => {
      active++;
      maxActive = Math.max(maxActive, active);
      sent.push(query);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active--;
      if (query === 'fail') throw new Error('query failed');
      return { rows: [query] };
    }) as never);
    const client = new SerialPgClient();

    const results = await Promise.allSettled(
      ['a', 'fail', 'b', 'c'].map((query) => client.query(query)),
    );

    expect(maxActive).toBe(1);
    expect(sent).toEqual(['a', 'fail', 'b', 'c']);
    expect(results.map((result) => result.status)).toEqual([
      'fulfilled',
      'rejected',
      'fulfilled',
      'fulfilled',
    ]);
    expect((results[3] as PromiseFulfilledResult<unknown>).value).toEqual({
      rows: ['c'],
    });
  });

  it('leaves callback queries to pg', () => {
    const query = jest
      .spyOn(Client.prototype, 'query')
      .mockImplementation((() => undefined) as never);
    const callback = () => undefined;

    (new SerialPgClient().query as (...args: unknown[]) => unknown)(
      'select 1',
      callback,
    );

    expect(query.mock.calls[0]).toEqual(['select 1', callback]);
  });
});
