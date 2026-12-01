import { Test, TestingModule } from '@nestjs/testing';
import { UsersService } from './users.service';
import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { PrismaService } from '../database/prisma.service';
import { UploadService } from '../upload/upload.service';
import { SecurityLog } from '../security/security-log.service';

describe('UsersService', () => {
  const userId = '00000000-0000-4000-8000-000000000001';
  const newAvatar = 'EasyApartment/avatars/new-avatar';
  const findUnique = jest.fn<(args: unknown) => Promise<unknown>>();
  const update = jest.fn(async () => ({}));
  const insert = jest.fn(async ({ data }: { data: object }) => ({
    id: userId,
    sessionVersion: 0,
    ...data,
  }));
  const deleteImage = jest.fn<(publicId: string) => Promise<object>>(
    async () => ({ result: 'ok' }),
  );
  let service: UsersService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UsersService,
        {
          provide: PrismaService,
          useValue: { user: { findUnique, update, create: insert } },
        },
        { provide: UploadService, useValue: { deleteImage } },
        SecurityLog,
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('deletes the previous image when it is a stored avatar', async () => {
    findUnique.mockResolvedValueOnce({
      id: userId,
      avatarPublicId: 'EasyApartment/avatars/old-avatar',
    });
    await service.updateAvatar(
      userId,
      'https://example.invalid/a.png',
      newAvatar,
    );
    expect(deleteImage).toHaveBeenCalledWith(
      'EasyApartment/avatars/old-avatar',
    );
  });

  it.each([
    'EasyApartment/invoice-slips/other-tenant-slip',
    'EasyApartment/maintenance/other-room-photo',
    'EasyApartment/avatars-other/file',
  ])('never deletes %s linked to a profile', async (avatarPublicId) => {
    findUnique.mockResolvedValueOnce({ id: userId, avatarPublicId });
    await service.updateAvatar(
      userId,
      'https://example.invalid/a.png',
      newAvatar,
    );
    expect(update).toHaveBeenCalled();
    expect(deleteImage).not.toHaveBeenCalled();
  });

  it('creates admin-registered accounts without an avatar', async () => {
    await service.createUserByAdmin({
      email: 'tenant@example.test',
      role: 'tenant',
      profile: {
        fullName: 'Test Tenant',
        phone: '0800000000',
        idCardNumber: '0000000000000',
        avatarUrl: null,
        avatarPublicId: null,
      },
    });
    expect(insert.mock.calls[0][0].data).toEqual(
      expect.objectContaining({ avatarUrl: null, avatarPublicId: null }),
    );
  });
});
