const path = require('node:path');
const { CloudinaryProvider } = require('../dist/config/cloudinary.config');
const { UploadService } = require('../dist/upload/upload.service');

require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });

async function checkUpload() {
  CloudinaryProvider.useFactory();
  const service = new UploadService();
  // A synthetic one-pixel PNG. No tenant files or database access are needed.
  const buffer = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNgYGAAAAAEAAH2FzhVAAAAAElFTkSuQmCC',
    'base64',
  );
  const asset = await service.uploadImage(
    { buffer, size: buffer.length, mimetype: 'image/png' },
    'test-payment-review',
  );
  console.log('Uploaded test image:', asset.public_id);
  try {
    const response = await fetch(asset.secure_url, { signal: AbortSignal.timeout(30000) });
    const image = Buffer.from(await response.arrayBuffer());
    if (!response.ok || !image.subarray(0, 8).equals(buffer.subarray(0, 8))) {
      throw new Error('IMAGE_CHECK_FAILED');
    }
  } finally {
    const deletion = await service.deleteImage(asset.public_id);
    if (deletion.result !== 'ok') throw new Error('CLEANUP_FAILED');
    console.log('Removed test image.');
  }
  console.log('PASS - uploaded, downloaded and deleted the test image.');
}

checkUpload().catch((error) => {
  const diagnostics = [error.code, error.message, error.cause?.code].join(' ');
  const code = diagnostics.match(/ENOTFOUND|ECONNRESET|EAI_AGAIN|ETIMEDOUT|IMAGE_CHECK_FAILED|CLEANUP_FAILED/)?.[0];
  const status = Number(error.http_code || error.status);
  const hints = [
    [/cloud[ _]name.*(?:invalid|unknown|disabled|not found)|(?:invalid|unknown|disabled) cloud[ _]name/i, 'check Cloud name on the Dashboard'],
    [/api[ _]key/i, 'check the API Key and Cloud name belong to the same environment and the key is active'],
    [/invalid signature/i, 'check the API Secret matches the selected API Key'],
    [/stale request|invalid timestamp/i, 'check the system clock'],
  ];
  const hint = status === 401 && hints.find(([pattern]) => pattern.test(diagnostics));
  console.error('FAIL -', code || status || 'connection or configuration error', hint ? hint[1] : '');
  process.exitCode = 1;
});
