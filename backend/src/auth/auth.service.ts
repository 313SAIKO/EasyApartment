// src/auth/auth.service.ts

import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import { UsersService } from '../users/users.service';

import { JwtService } from '@nestjs/jwt';

import { AuthDto } from './dto/auth.dto';

import * as argon2 from 'argon2';

import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { SecurityLog } from '../security/security-log.service';

export const INVALID_CREDENTIALS = 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';

@Injectable()
export class AuthService {
  private dummyHash?: Promise<string>;

  constructor(
    private usersService: UsersService,
    private jwtService: JwtService,
    private config: ConfigService,
    private securityLog: SecurityLog,
  ) {}

  private unknownUserHash() {
    this.dummyHash ??= argon2.hash(randomUUID());
    return this.dummyHash;
  }

  private normalizeEmail(email: string) {
    return email.trim().toLowerCase(); //ทำให้อีเมลเป็นมาตรฐานเดียวกัน ลบช่องว่างข้างหน้า-ข้างหลัง + แปลงเป็นตัวพิมพ์เล็กทั้งหมด
  }
  private async signTokens(user: {
    id: string;
    email: string;
    role: string;
    sessionVersion: number;
  }) {
    const accessSecret = this.config.getOrThrow<string>('JWT_ACCESS_SECRET');

    const refreshSecret = this.config.getOrThrow<string>('JWT_REFRESH_SECRET');

    const accessExp = parseInt(
      this.config.get<string>('JWT_ACCESS_EXPIRATION') ?? '900',
      10,
    );

    const refreshExp = parseInt(
      this.config.get<string>('JWT_REFRESH_EXPIRATION') ?? '604800',
      10,
    );

    const payload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      version: user.sessionVersion,
    };

    const [access_token, refresh_token] = await Promise.all([
      this.jwtService.signAsync(payload, {
        secret: accessSecret,
        expiresIn: accessExp,
      }),

      this.jwtService.signAsync(payload, {
        secret: refreshSecret,
        expiresIn: refreshExp,
        jwtid: randomUUID(),
      }),
    ]);

    return { access_token, refresh_token };
  }

  private async storeRefreshHash(
    userId: string,
    refreshToken: string,
    version: number,
  ) {
    const hash = await argon2.hash(refreshToken);

    const result = await this.usersService.setRefreshTokenHash(
      userId,
      hash,
      version,
    );
    if (!result.count)
      throw new UnauthorizedException('Session changed; sign in again');
  }

  async signIn(dto: AuthDto) {
    const email = this.normalizeEmail(dto.email);

    const user = await this.usersService.findByEmailWithSecrets(email);

    // Verify against a dummy hash for unknown emails and return one message,
    // so neither the response nor its timing reveals which emails exist.
    const passwordMatches = await argon2.verify(
      user?.passwordHash ?? (await this.unknownUserHash()),
      dto.password,
    );
    if (!user || !passwordMatches) {
      this.securityLog.record('auth.login.failure', 'failure', {
        reason: user ? 'wrong_password' : 'unknown_email',
        user_id: user ? String(user._id) : undefined,
        email_hash: this.securityLog.emailHash(email),
      });
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }

    const tokens = await this.signTokens({
      id: String(user._id),
      email: user.email,
      role: user.role,
      sessionVersion: user.sessionVersion,
    });

    await this.storeRefreshHash(
      String(user._id),
      tokens.refresh_token,
      user.sessionVersion,
    );
    this.securityLog.record('auth.login.success', 'success', {
      user_id: String(user._id),
      role: user.role,
    });

    return {
      ...tokens,
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        sessionVersion: user.sessionVersion,
        profile: user.profile ?? null,
      },
    };
  }

  async refreshTokens(userId: string, refreshToken: string, version?: number) {
    const user = await this.usersService.findByIdWithRefresh(userId);

    const refused = (reason: string) => {
      this.securityLog.record('auth.refresh.failure', 'failure', {
        reason,
        user_id: userId,
      });
      return new ForbiddenException('Access denied');
    };
    // Logged out, password changed or reset since this token was issued.
    if (!user?.refreshTokenHash || user.sessionVersion !== version)
      throw refused('session_revoked');

    const matches = await argon2.verify(user.refreshTokenHash, refreshToken);
    // A correctly signed token that was already rotated: replay of an old or
    // stolen refresh token, or a lost response during a page change.
    if (!matches) throw refused('token_reuse');

    const tokens = await this.signTokens({
      id: userId,
      email: user.email,
      role: user.role,
      sessionVersion: user.sessionVersion,
    });
    const hash = await argon2.hash(tokens.refresh_token);
    const rotated = await this.usersService.replaceRefreshTokenHash(
      userId,
      user.refreshTokenHash,
      hash,
    );
    if (!rotated) throw refused('concurrent_refresh');
    this.securityLog.record('auth.refresh.success', 'success', {
      user_id: userId,
      role: user.role,
    });

    return tokens;
  }

  async logout(userId: string) {
    await this.usersService.revokeSessions(userId);
    this.securityLog.record('auth.logout', 'success', { user_id: userId });

    return { success: true };
  }

  async getProfile(userId: string) {
    const user = await this.usersService.findById(userId);
    if (!user) {
      throw new ForbiddenException('User not found');
    }

    return {
      userId: String(user._id),
      email: user.email,
      role: user.role,
      sessionVersion: user.sessionVersion,
      profile: user.profile, // ถ้ามี
    };
  }
}
