// src/auth/strategies/refresh.strategy.ts
import { Injectable, UnauthorizedException } from '@nestjs/common';

import { PassportStrategy } from '@nestjs/passport';

import { Strategy } from 'passport-jwt';
import type { Request } from 'express';
import { ConfigService } from '@nestjs/config';

import { isUUID } from 'class-validator';
import type { JwtPayload } from '../types/jwt-payload.type';
import { readRefreshCookie } from '../refresh-cookie';

@Injectable()
export class RefreshStrategy extends PassportStrategy(Strategy, 'jwt-refresh') {
  constructor(config: ConfigService) {
    super({
      // Only the httpOnly cookie is accepted; page scripts never hold this token.
      jwtFromRequest: readRefreshCookie,

      ignoreExpiration: false,

      secretOrKey: config.getOrThrow<string>('JWT_REFRESH_SECRET'),

      passReqToCallback: true,
    });
  }

  validate(req: Request, payload: JwtPayload) {
    const refreshToken = readRefreshCookie(req);
    if (
      !refreshToken ||
      typeof payload.sub !== 'string' ||
      !isUUID(payload.sub)
    ) {
      throw new UnauthorizedException();
    }

    return { ...payload, refreshToken };
  }
}
