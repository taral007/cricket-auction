// ============================================================================
//  UPLOADS  —  shared multer setup for image uploads (player photos, payment
//  QR codes, payment screenshots). Files land in server/uploads and are served
//  at /uploads/<file> by the server.
// ============================================================================

import multer from 'multer';
import { fileURLToPath } from 'url';
import { dirname, join, extname } from 'path';
import { mkdirSync } from 'fs';
import { nanoid } from 'nanoid';

const __dirname = dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = join(__dirname, '..', 'uploads');
mkdirSync(UPLOADS_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => cb(null, nanoid(12) + extname(file.originalname || '.jpg')),
});

export const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
  fileFilter: (_req, file, cb) => {
    if (/^image\//.test(file.mimetype)) cb(null, true);
    else cb(new Error('Please upload an image file.'));
  },
});

// Public URL path for an uploaded file object from multer.
export function publicPath(file) {
  return file ? '/uploads/' + file.filename : null;
}
