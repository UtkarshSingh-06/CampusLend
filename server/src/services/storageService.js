import fs from 'fs/promises';
import path from 'path';
import { UPLOAD_DIR, ensureUploadDir } from '../config/uploads.js';
import { unprocessable } from '../utils/errors.js';

const SIGNATURES = [
  { mime: 'image/jpeg', test: (buf) => buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff },
  {
    mime: 'image/png',
    test: (buf) =>
      buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47,
  },
  { mime: 'image/gif', test: (buf) => buf.slice(0, 3).toString() === 'GIF' },
  {
    mime: 'image/webp',
    test: (buf) =>
      buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP',
  },
];

export function detectImageMime(buffer) {
  return SIGNATURES.find((entry) => entry.test(buffer))?.mime || null;
}

export async function assertUploadedImage(filePath) {
  const handle = await fs.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(16);
    await handle.read(buffer, 0, 16, 0);
    const mime = detectImageMime(buffer);
    if (!mime) {
      throw unprocessable('File content is not a supported image');
    }
    return mime;
  } finally {
    await handle.close();
  }
}

export async function storeLocalFile(file) {
  ensureUploadDir();
  await assertUploadedImage(file.path);
  return { url: `/uploads/${file.filename}`, provider: 'local' };
}

export async function deleteLocalFile(url) {
  if (!url?.startsWith('/uploads/')) return;
  const filename = path.basename(url);
  const full = path.join(UPLOAD_DIR, filename);
  await fs.unlink(full).catch(() => {});
}

export function storageStatus() {
  const provider = process.env.STORAGE_PROVIDER || 'local';
  if (provider === 'local') {
    return { provider: 'local', ready: true };
  }
  return {
    provider,
    ready: false,
    reason: 'Object storage credentials are not configured',
  };
}
