import {
  Controller,
  Post,
  Delete,
  UseInterceptors,
  UploadedFile,
  Req,
  UseGuards,
  Logger,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Request } from 'express';
import { IMAGE_UPLOAD_LIMITS, UploadService } from './upload.service';
import { UsersService } from '../users/users.service';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import type { JwtPayload } from '../auth/types/jwt-payload.type';

// Payment slips and maintenance photos are uploaded through their own
// endpoints, which check ownership and store the image on that record.
@Controller('upload')
@UseGuards(AccessTokenGuard)
export class UploadController {
  private readonly logger = new Logger(UploadController.name);

  constructor(
    private uploadService: UploadService,
    private usersService: UsersService,
  ) {}

  @Delete('avatars')
  removeAvatar(@Req() req: Request & { user: JwtPayload }) {
    return this.usersService.removeAvatar(req.user.sub);
  }

  @Post('avatars')
  @UseInterceptors(FileInterceptor('file', { limits: IMAGE_UPLOAD_LIMITS }))
  async uploadAvatar(
    @UploadedFile() file: Express.Multer.File,
    @Req() req: Request & { user: JwtPayload },
  ) {
    const result = await this.uploadService.uploadImage(file, 'avatars');
    try {
      return await this.usersService.updateAvatar(
        req.user.sub,
        result.secure_url,
        result.public_id,
      );
    } catch (error) {
      await this.uploadService
        .deleteImage(result.public_id)
        .catch(() => this.logger.warn('Avatar cleanup failed'));
      throw error;
    }
  }
}
