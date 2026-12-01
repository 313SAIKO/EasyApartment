import { Client } from 'pg';

/**
 * Prisma's query interpreter can send several queries at once inside an
 * interactive transaction, which share one pg connection. pg 8 queues them
 * internally but warns that this is removed in pg 9. This client keeps the
 * same order and results by waiting for each promise query to finish before
 * sending the next one.
 */
export class SerialPgClient extends Client {
  private queryTail: Promise<unknown> = Promise.resolve();

  // pg's overloads cannot be re-declared one by one without changing them.
  query(...args: unknown[]): any {
    const callback =
      typeof args[args.length - 1] === 'function' ||
      typeof (args[0] as { submit?: unknown } | null)?.submit === 'function';
    const send = () =>
      (super.query as (...values: unknown[]) => unknown).apply(this, args);
    // Callback and Submittable queries keep pg's own behavior.
    if (callback) return send();
    const result = this.queryTail.then(send);
    this.queryTail = result.catch(() => undefined);
    return result;
  }
}
