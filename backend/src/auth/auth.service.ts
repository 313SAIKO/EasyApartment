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

/** How long the previous refresh token still gets its replacement back. */
export const REFRESH_GRACE_MS = 30_000;

type TokenUser = {
  _id: string;
  email: string;
  role: string;
  sessionVersion: number;
};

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
  private signAccessToken(user: TokenUser) {
    return this.jwtService.signAsync(this.payload(user), {
      secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: parseInt(
        this.config.get<string>('JWT_ACCESS_EXPIRATION') ?? '900',
        10,
      ),
    });
  }

  /**
   * The same ID, family and issue time always produce the same token. That
   * lets a lost response be answered again without storing the token itself.
   */
  private signRefreshToken(
    user: TokenUser,
    id: string,
    family: string,
    issuedAt: Date,
  ) {
    return this.jwtService.signAsync(
      {
        ...this.payload(user),
        family,
        iat: Math.floor(issuedAt.getTime() / 1000),
      },
      {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        expiresIn: parseInt(
          this.config.get<string>('JWT_REFRESH_EXPIRATION') ?? '604800',
          10,
        ),
        jwtid: id,
      },
    );
  }

  private payload(user: TokenUser) {
    return {
      sub: String(user._id),
      email: user.email,
      role: user.role,
      version: user.sessionVersion,
    };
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

    const refreshTokenId = randomUUID();
    const refreshFamilyId = randomUUID();
    const [access_token, refresh_token] = await Promise.all([
      this.signAccessToken(user),
      this.signRefreshToken(user, refreshTokenId, refreshFamilyId, new Date()),
    ]);
    const stored = await this.usersService.startRefreshFamily(
      String(user._id),
      {
        refreshTokenHash: await argon2.hash(refresh_token),
        previousRefreshTokenHash: null,
        refreshTokenId,
        refreshFamilyId,
        refreshRotatedAt: null,
      },
      user.sessionVersion,
    );
    if (!stored.count)
      throw new UnauthorizedException('Session changed; sign in again');
    this.securityLog.record('auth.login.success', 'success', {
      user_id: String(user._id),
      role: user.role,
    });

    return {
      access_token,
      refresh_token,
      user: {
        id: user._id,
        email: user.email,
        role: user.role,
        sessionVersion: user.sessionVersion,
        profile: user.profile ?? null,
      },
    };
  }

  async refreshTokens(
    userId: string,
    refreshToken: string,
    version?: number,
    family?: string,
  ) {
    const refused = (reason: string) => {
      this.securityLog.record('auth.refresh.failure', 'failure', {
        reason,
        user_id: userId,
      });
      return new ForbiddenException('Access denied');
    };

    // A second pass is needed only when another request rotated this same
    // token in between; by then it is the previous token.
    for (let attempt = 0; attempt < 2; attempt++) {
      const user = await this.usersService.findByIdWithRefresh(userId);
      // Logged out, password changed or reset since this token was issued.
      if (!user?.refreshTokenHash || user.sessionVersion !== version)
        throw refused('session_revoked');

      const succeeded = async (refresh_token: string, reason?: string) => {
        const access_token = await this.signAccessToken(user);
        this.securityLog.record('auth.refresh.success', 'success', {
          reason,
          user_id: userId,
          role: user.role,
        });
        return { access_token, refresh_token };
      };

      if (await argon2.verify(user.refreshTokenHash, refreshToken)) {
        const refreshTokenId = randomUUID();
        // Sessions from before families existed get one on first rotation.
        const refreshFamilyId = user.refreshFamilyId ?? randomUUID();
        const refreshRotatedAt = new Date();
        const next = await this.signRefreshToken(
          user,
          refreshTokenId,
          refreshFamilyId,
          refreshRotatedAt,
        );
        const rotated = await this.usersService.rotateRefreshToken(
          userId,
          user.refreshTokenHash,
          {
            refreshTokenHash: await argon2.hash(next),
            previousRefreshTokenHash: user.refreshTokenHash,
            refreshTokenId,
            refreshFamilyId,
            refreshRotatedAt,
          },
        );
        if (rotated) return succeeded(next);
        continue;
      }

      // The browser may never have received the replacement (page change,
      // closed tab, dropped connection). For a short time, answer with that
      // same replacement. Nothing is written, so the window cannot be extended.
      if (
        user.previousRefreshTokenHash &&
        user.refreshTokenId &&
        user.refreshFamilyId &&
        user.refreshRotatedAt &&
        Date.now() - user.refreshRotatedAt.getTime() <= REFRESH_GRACE_MS &&
        (await argon2.verify(user.previousRefreshTokenHash, refreshToken))
      )
        return succeeded(
          await this.signRefreshToken(
            user,
            user.refreshTokenId,
            user.refreshFamilyId,
            user.refreshRotatedAt,
          ),
          'grace_reissue',
        );

      // A newer sign-in (for example on another device) took over. This is
      // not theft, and must not sign the newer session out.
      if (!family || family !== user.refreshFamilyId)
        throw refused('session_replaced');

      // Two parties hold tokens from one sign-in. Which one is the user is
      // unknown, so end the session for both.
      await this.usersService.revokeRefreshFamily(
        userId,
        family,
        user.sessionVersion,
      );
      throw refused('token_reuse');
    }
    throw refused('concurrent_refresh');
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
