import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import {
  ExecutionContext,
  INestApplication,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { UsersService } from '../users/users.service';
import { UploadController } from './upload.controller';
import { UploadService } from './upload.service';

describe('UploadController', () => {
  const userId = '00000000-0000-4000-8000-000000000001';
  const uploadImage = jest.fn<
    (file: unknown, folder: string) => Promise<object>
  >(async () => ({
    secure_url: 'https://example.invalid/avatar.png',
    public_id: 'EasyApartment/avatars/test-avatar',
  }));
  const deleteImage = jest.fn<(publicId: string) => Promise<object>>(
    async () => ({ result: 'ok' }),
  );
  const updateAvatar = jest.fn(
    async (_id: string, url: string, publicId: string) => ({
      message: 'Avatar updated',
      avatar: { url, publicId },
    }),
  );
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [UploadController],
      providers: [
        { provide: UploadService, useValue: { uploadImage, deleteImage } },
        {
          provide: UsersService,
          useValue: { updateAvatar, removeAvatar: jest.fn() },
        },
      ],
    })
      .overrideGuard(AccessTokenGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest().user = {
            sub: userId,
            role: 'tenant',
          };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });
  afterAll(() => app.close());

  it('stores an uploaded avatar in the avatars folder', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/upload/avatars')
      .attach('file', Buffer.from('avatar'), 'avatar.png')
      .expect(201);
    expect(uploadImage).toHaveBeenCalledWith(expect.anything(), 'avatars');
    expect(updateAvatar).toHaveBeenCalledWith(
      userId,
      'https://example.invalid/avatar.png',
      'EasyApartment/avatars/test-avatar',
    );
    expect(response.body.avatar.publicId).toBe(
      'EasyApartment/avatars/test-avatar',
    );
  });

  it.each(['slips', 'maintenance'])(
    'does not accept %s uploads that would replace the avatar',
    async (type) => {
      await request(app.getHttpServer())
        .post(`/api/v1/upload/${type}`)
        .attach('file', Buffer.from('image'), 'image.png')
        .expect(404);
      expect(uploadImage).not.toHaveBeenCalled();
      expect(updateAvatar).not.toHaveBeenCalled();
    },
  );

  it('removes the new image when the profile cannot be updated', async () => {
    updateAvatar.mockRejectedValueOnce(new NotFoundException());
    await request(app.getHttpServer())
      .post('/api/v1/upload/avatars')
      .attach('file', Buffer.from('avatar'), 'avatar.png')
      .expect(404);
    expect(deleteImage).toHaveBeenCalledWith(
      'EasyApartment/avatars/test-avatar',
    );
  });
});
