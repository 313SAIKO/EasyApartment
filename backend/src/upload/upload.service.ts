import {
  Injectable,
  Optional,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { v2 as cloudinary } from 'cloudinary';
import type { UploadApiResponse } from 'cloudinary';
import { randomUUID } from 'node:crypto';
import { SecurityLog } from '../security/security-log.service';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** multer limits for routes that accept images. */
export const IMAGE_UPLOAD_LIMITS = { fileSize: MAX_IMAGE_BYTES, files: 5 };

/**
 * Identify JPEG, PNG and WebP from the file's first bytes. The browser's
 * Content-Type and file name are chosen by the client, so they are not trusted.
 */
export function detectImageType(buffer: Buffer | undefined) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff)
    return 'jpg';
  if (
    buffer
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
  )
    return 'png';
  if (
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  )
    return 'webp';
  return null;
}

@Injectable()
export class UploadService {
  constructor(@Optional() private readonly securityLog?: SecurityLog) {}

  /** Throws unless the file is a JPEG, PNG or WebP image of at most 5 MB. */
  assertImage(file: Express.Multer.File | undefined) {
    if (!file) {
      throw new BadRequestException('File is required');
    }
    if (file.size > MAX_IMAGE_BYTES || file.buffer?.length > MAX_IMAGE_BYTES) {
      this.securityLog?.record('upload.rejected', 'failure', {
        reason: 'too_large',
      });
      throw new BadRequestException('File size must not exceed 5MB');
    }
    const format = detectImageType(file.buffer);
    if (!format) {
      // Bytes that are not an image, whatever the file name or Content-Type said.
      this.securityLog?.record('upload.rejected', 'failure', {
        reason: 'not_an_image',
      });
      throw new BadRequestException(
        'Only JPEG, PNG or WebP images are allowed',
      );
    }
    return format;
  }

  async uploadImage(file: Express.Multer.File, folder: string) {
    this.assertImage(file);

    const config = cloudinary.config();
    if (!config.cloud_name || !config.api_key || !config.api_secret) {
      throw new ServiceUnavailableException(
        'Image uploads are not configured; contact the administrator',
      );
    }
    const uniqueFileName = randomUUID();
    return new Promise<UploadApiResponse>((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder: `EasyApartment/${folder}`,
            public_id: uniqueFileName,
            resource_type: 'image',
            // Cloudinary re-checks the decoded format as a second barrier.
            allowed_formats: ['jpg', 'png', 'webp'],
          },
          (error, result) => {
            if (error) return reject(error);
            if (!result)
              return reject(new Error('Cloudinary returned no upload result'));
            resolve(result);
          },
        )
        .end(file.buffer);
    });
  }

  async deleteImage(publicId: string) {
    if (!publicId) {
      throw new BadRequestException('Public ID is required');
    }

    return cloudinary.uploader.destroy(publicId);
  }
}
