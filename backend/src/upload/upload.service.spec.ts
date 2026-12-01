import { describe, expect, it } from '@jest/globals';
import { BadRequestException } from '@nestjs/common';
import { detectImageType, UploadService } from './upload.service';

const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC',
  'base64',
);
const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, ...Buffer.alloc(12)]);
const webp = Buffer.concat([
  Buffer.from('RIFF'),
  Buffer.alloc(4),
  Buffer.from('WEBPVP8 '),
]);
const file = (buffer: Buffer, mimetype = 'image/png') =>
  ({ buffer, size: buffer.length, mimetype }) as Express.Multer.File;

describe('UploadService image checks', () => {
  const service = new UploadService();

  it.each([
    [png, 'png'],
    [jpeg, 'jpg'],
    [webp, 'webp'],
  ])('recognises %#', (buffer, format) => {
    expect(detectImageType(buffer)).toBe(format);
    expect(service.assertImage(file(buffer))).toBe(format);
  });

  it.each([
    ['HTML named as PNG', Buffer.from('<html><script>alert(1)</script>')],
    ['SVG', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')],
    ['GIF', Buffer.from('GIF89a\x01\x00\x01\x00\x00\x00\x00')],
    ['PDF', Buffer.from('%PDF-1.7 synthetic test file')],
    ['empty file', Buffer.alloc(0)],
  ])('rejects %s even with an image Content-Type', (_name, buffer) => {
    expect(() => service.assertImage(file(buffer, 'image/png'))).toThrow(
      BadRequestException,
    );
  });

  it('rejects files over 5 MB and a missing file', () => {
    const large = Buffer.concat([png, Buffer.alloc(5 * 1024 * 1024)]);
    expect(() => service.assertImage(file(large))).toThrow(
      'File size must not exceed 5MB',
    );
    expect(() => service.assertImage(undefined)).toThrow('File is required');
  });
});
