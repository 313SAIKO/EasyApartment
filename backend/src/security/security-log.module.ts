import { Global, MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import { requestContext } from './request-context';
import { SecurityLog } from './security-log.service';

/** HTTP statuses that are security events whatever route produced them. */
const STATUS_EVENTS = {
  403: 'access.denied',
  413: 'upload.rejected',
  429: 'rate_limit.exceeded',
} as const;

@Global()
@Module({ providers: [SecurityLog], exports: [SecurityLog] })
export class SecurityLogModule implements NestModule {
  constructor(private readonly log: SecurityLog) {}

  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply((req: Request, res: Response, next: NextFunction) => {
        const context = {
          requestId: randomUUID(),
          ip: req.ip,
          method: req.method,
          // Path only: query strings can carry personal data.
          path: req.originalUrl.split('?')[0],
        };
        res.setHeader('X-Request-Id', context.requestId);
        res.on('finish', () => {
          const event =
            STATUS_EVENTS[res.statusCode as keyof typeof STATUS_EVENTS];
          // A refused refresh is already recorded with its reason.
          if (!event || res.locals.securityEventRecorded) return;
          requestContext.run(context, () =>
            this.log.record(event, 'failure', {
              status: res.statusCode,
              reason: event === 'upload.rejected' ? 'too_large' : undefined,
            }),
          );
        });
        requestContext.run(context, () => next());
      })
      .forRoutes('*path');
  }
}
