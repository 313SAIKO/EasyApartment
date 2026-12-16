import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { DEMO_ACCOUNT_LOCKED, isLockedDemoAccount } from '../config/demo';
import { Prisma, User, UserRole } from '@prisma/client';
import { randomBytes } from 'node:crypto';
import * as argon2 from 'argon2';
import { PrismaService } from '../database/prisma.service';
import { UploadService } from '../upload/upload.service';
import { CreateUserByAdminDto } from './dto/user.dto';
import { SecurityLog } from '../security/security-log.service';

// Cloudinary public IDs created by UploadService.uploadImage(file, 'avatars').
const AVATAR_FOLDER = 'EasyApartment/avatars/';

/** The refresh token currently accepted for a user, and the one it replaced. */
export type RefreshTokenState = {
  refreshTokenHash: string;
  previousRefreshTokenHash: string | null;
  refreshTokenId: string;
  refreshFamilyId: string;
  refreshRotatedAt: Date | null;
};

function publicUser(user: User) {
  return {
    _id: user.id,
    email: user.email,
    role: user.role,
    sessionVersion: user.sessionVersion,
    profile: {
      fullName: user.fullName,
      phone: user.phone,
      idCardNumber: user.idCardNumber,
      birthDate: user.birthDate,
      avatar: { url: user.avatarUrl, publicId: user.avatarPublicId },
    },
  };
}

@Injectable()
export class UsersService {
  constructor(
    private readonly db: PrismaService,
    private readonly uploadService: UploadService,
    private readonly securityLog: SecurityLog,
  ) {}

  async findByEmail(email: string) {
    const user = await this.db.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    return user ? publicUser(user) : null;
  }

  async findByEmailWithSecrets(email: string) {
    const user = await this.db.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });
    return user
      ? { ...publicUser(user), passwordHash: user.passwordHash }
      : null;
  }

  async findByIdWithRefresh(id: string) {
    const user = await this.db.user.findUnique({ where: { id } });
    return user
      ? {
          ...publicUser(user),
          refreshTokenHash: user.refreshTokenHash,
          previousRefreshTokenHash: user.previousRefreshTokenHash,
          refreshTokenId: user.refreshTokenId,
          refreshFamilyId: user.refreshFamilyId,
          refreshRotatedAt: user.refreshRotatedAt,
        }
      : null;
  }

  private async insert(data: Prisma.UserCreateInput) {
    try {
      return publicUser(await this.db.user.create({ data }));
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new BadRequestException('Email already exists');
      }
      throw error;
    }
  }

  startRefreshFamily(
    id: string,
    state: RefreshTokenState,
    sessionVersion: number,
  ) {
    return this.db.user.updateMany({
      where: { id, sessionVersion },
      data: state,
    });
  }

  /** Compare-and-swap on the current hash, so one token rotates only once. */
  async rotateRefreshToken(
    id: string,
    currentHash: string,
    next: RefreshTokenState,
  ) {
    const result = await this.db.user.updateMany({
      where: { id, refreshTokenHash: currentHash },
      data: next,
    });
    return result.count === 1;
  }

  /** Revoke only while this family is current, so that a replay racing with a
   * new sign-in cannot end the new session. */
  async revokeRefreshFamily(
    id: string,
    refreshFamilyId: string,
    sessionVersion: number,
  ) {
    const result = await this.db.user.updateMany({
      where: { id, refreshFamilyId, sessionVersion },
      data: { refreshTokenHash: null, sessionVersion: { increment: 1 } },
    });
    return result.count === 1;
  }

  setRole(id: string, role: UserRole) {
    return this.db.user.updateMany({
      where: { id },
      data: { role, refreshTokenHash: null, sessionVersion: { increment: 1 } },
    });
  }

  async createUserByAdmin(dto: CreateUserByAdminDto) {
    const temporaryPassword = randomBytes(18).toString('base64url');
    const user = await this.insert({
      email: dto.email.trim().toLowerCase(),
      role: dto.role,
      passwordHash: await argon2.hash(temporaryPassword),
      fullName: dto.profile.fullName,
      phone: dto.profile.phone,
      idCardNumber: dto.profile.idCardNumber,
      birthDate: dto.profile.birthDate ? new Date(dto.profile.birthDate) : null,
      avatarUrl: null,
      avatarPublicId: null,
    });
    this.securityLog.record('admin.user.created', 'success', {
      target_user_id: String(user._id),
      reason: `role:${dto.role}`,
    });
    return { message: 'User created successfully', temporaryPassword, user };
  }

  async changePassword(
    id: string,
    oldPassword: string,
    newPassword: string,
    confirmation: string,
  ) {
    const user = await this.db.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException();
    // 400, not 401: a 401 means "session expired" to the web app, which would
    // refresh and resend the request, doubling the password guesses.
    const failed = (reason: string) =>
      this.securityLog.record('auth.password.change_failed', 'failure', {
        reason,
        user_id: id,
      });
    // A visitor must not lock everyone else out of the shared demo accounts.
    if (isLockedDemoAccount(user.email)) {
      failed('demo_account_locked');
      throw new ForbiddenException(DEMO_ACCOUNT_LOCKED);
    }
    if (!(await argon2.verify(user.passwordHash, oldPassword))) {
      failed('wrong_current_password');
      throw new BadRequestException('Incorrect password');
    }
    if (
      typeof newPassword !== 'string' ||
      newPassword.length < 8 ||
      newPassword !== confirmation
    ) {
      failed('invalid_new_password');
      throw new BadRequestException(
        'Password must have at least 8 characters and match confirmation',
      );
    }
    await this.db.user.update({
      where: { id },
      data: {
        passwordHash: await argon2.hash(newPassword),
        refreshTokenHash: null,
        sessionVersion: { increment: 1 },
      },
    });
    this.securityLog.record('auth.password.changed', 'success', {
      user_id: id,
    });
    return { message: 'Password changed successfully' };
  }

  async updateAvatar(id: string, avatarUrl: string, avatarPublicId: string) {
    const user = await this.db.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException();
    await this.db.user.update({
      where: { id },
      data: { avatarUrl, avatarPublicId },
    });
    // Delete only an image this service stored as an avatar, never a slip or
    // maintenance photo that an older client may have linked to the profile.
    if (
      user.avatarPublicId?.startsWith(AVATAR_FOLDER) &&
      user.avatarPublicId !== avatarPublicId
    )
      await this.uploadService.deleteImage(user.avatarPublicId);
    return {
      message: 'Avatar updated',
      avatar: { url: avatarUrl, publicId: avatarPublicId },
    };
  }

  revokeSessions(id: string) {
    return this.db.user.updateMany({
      where: { id },
      data: {
        refreshTokenHash: null,
        sessionVersion: { increment: 1 },
      },
    });
  }

  async resetTenantPassword(email: string) {
    if (isLockedDemoAccount(email)) {
      this.securityLog.record('admin.password.reset', 'failure', {
        reason: 'demo_account_locked',
      });
      throw new ForbiddenException(DEMO_ACCOUNT_LOCKED);
    }
    const temporaryPassword = randomBytes(18).toString('base64url');
    const where = {
      email: email.trim().toLowerCase(),
      role: 'tenant' as const,
    };
    const target = await this.db.user.findFirst({
      where,
      select: { id: true },
    });
    const result = await this.db.user.updateMany({
      where,
      data: {
        passwordHash: await argon2.hash(temporaryPassword),
        refreshTokenHash: null,
        sessionVersion: { increment: 1 },
      },
    });
    if (!result.count) throw new NotFoundException('Tenant account not found');
    // Resets bypass the old password, so each one is worth reviewing.
    this.securityLog.record('admin.password.reset', 'success', {
      target_user_id: target?.id,
    });
    return { temporaryPassword };
  }

  async removeAvatar(id: string) {
    const user = await this.db.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException();
    // Unlink only this account's image. Cloud file cleanup remains with the upload workflow.
    await this.db.user.update({
      where: { id },
      data: { avatarUrl: null, avatarPublicId: null },
    });
    return { message: 'Avatar removed', avatar: { url: null, publicId: null } };
  }

  async findById(id: string) {
    const user = await this.db.user.findUnique({ where: { id } });
    return user ? publicUser(user) : null;
  }

  async updateProfile(
    id: string,
    profile: { fullName: string; phone: string },
  ) {
    return publicUser(
      await this.db.user.update({
        where: { id },
        data: {
          fullName: profile.fullName,
          phone: profile.phone,
        },
      }),
    );
  }
}
