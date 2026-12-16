// src/auth/auth.controller.ts

import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { AuthDto } from './dto/auth.dto';
import { AccessTokenGuard } from './guards/access-token.guard';
import { RefreshTokenGuard } from './guards/refresh-token.guard';
import type { JwtPayload } from './types/jwt-payload.type';
import {
  assertRefreshHeader,
  clearRefreshCookie,
  setRefreshCookie,
} from './refresh-cookie';
import { SecurityLog } from '../security/security-log.service';

// Accounts are created by an administrator (POST /users/admin/create-user);
// there is no public self-registration endpoint.
@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private securityLog: SecurityLog,
  ) {}

  // จำกัดการยิง signin เพื่อลด brute force
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('signin')
  async signin(
    @Body() dto: AuthDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { refresh_token, ...session } = await this.authService.signIn(dto);
    setRefreshCookie(res, refresh_token);
    return session;
  }

  @UseGuards(AccessTokenGuard)
  @Get('profile')
  async getProfile(@Req() req: Request & { user: JwtPayload }) {
    return this.authService.getProfile(req.user.sub);
  }

  // The guard reads the refresh token from the httpOnly cookie.
  @UseGuards(RefreshTokenGuard)
  @Post('refresh')
  async refresh(
    @Req() req: Request & { user: JwtPayload & { refreshToken: string } },
    @Res({ passthrough: true }) res: Response,
  ) {
    // Checked before the try block: a request another site forged without
    // the header must not clear the user's cookie either.
    try {
      assertRefreshHeader(req);
    } catch (error) {
      this.securityLog.record('auth.refresh.failure', 'failure', {
        reason: 'missing_csrf_header',
        user_id: req.user.sub,
      });
      res.locals.securityEventRecorded = true;
      throw error;
    }
    try {
      const { refresh_token, access_token } =
        await this.authService.refreshTokens(
          req.user.sub,
          req.user.refreshToken,
          req.user.version,
          req.user.family,
        );
      setRefreshCookie(res, refresh_token);
      return { access_token };
    } catch (error) {
      // AuthService records the reason for a refused refresh.
      res.locals.securityEventRecorded = true;
      clearRefreshCookie(res);
      throw error;
    }
  }

  @UseGuards(AccessTokenGuard)
  @Post('logout')
  async logout(
    @Req() req: Request & { user: JwtPayload },
    @Res({ passthrough: true }) res: Response,
  ) {
    clearRefreshCookie(res);
    return this.authService.logout(req.user.sub);
  }
}
