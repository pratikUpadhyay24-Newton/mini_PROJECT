const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { v2: cloudinary } = require('cloudinary');

const UPLOADS_DIR = path.join(__dirname, '..', 'public', 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = ALLOWED_MIME_TO_EXT[file.mimetype] || '.jpg';
    const randomName = `${crypto.randomUUID()}${ext}`;
    cb(null, randomName);
  },
});

function fileFilter(req, file, cb) {
  if (!ALLOWED_MIME_TO_EXT[file.mimetype]) {
    const err = new Error('Only JPG, PNG, and WebP images are allowed.');
    err.status = 400;
    return cb(err);
  }
  return cb(null, true);
}

const uploadRoomPhotos = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024, // 2 MB
    files: 8,
  },
});

function isCloudinaryEnabled() {
  return Boolean(process.env.CLOUDINARY_URL && process.env.CLOUDINARY_URL.trim());
}

async function persistUploadedPhotos(files = []) {
  if (!files || files.length === 0) return [];

  if (isCloudinaryEnabled()) {
    cloudinary.config({ cloudinary_url: process.env.CLOUDINARY_URL.trim() });
    const uploaded = [];
    try {
      for (const file of files) {
        const result = await cloudinary.uploader.upload(file.path, {
          folder: 'student-stay/rooms',
          resource_type: 'image',
        });
        uploaded.push({
          url: result.secure_url,
          publicId: result.public_id,
        });
        safeUnlink(file.path);
      }
      return uploaded;
    } catch (err) {
      cleanupRequestFiles(files);
      for (const item of uploaded) {
        if (item.publicId) {
          await cloudinary.uploader.destroy(item.publicId).catch(() => {});
        }
      }
      throw err;
    }
  }

  return files.map((file) => ({
    url: `/uploads/${file.filename}`,
    publicId: '',
  }));
}

function safeUnlink(filePath) {
  if (!filePath) return;
  fs.promises.unlink(filePath).catch(() => {});
}

function cleanupRequestFiles(files = []) {
  if (!Array.isArray(files)) return;
  for (const file of files) {
    if (file && file.path) {
      safeUnlink(file.path);
    }
  }
}

async function deleteStoredPhotos(photos = []) {
  if (!Array.isArray(photos) || photos.length === 0) return;

  if (isCloudinaryEnabled()) {
    cloudinary.config({ cloudinary_url: process.env.CLOUDINARY_URL.trim() });
  }

  for (const photo of photos) {
    if (!photo) continue;
    if (photo.publicId && isCloudinaryEnabled()) {
      await cloudinary.uploader.destroy(photo.publicId).catch(() => {});
    } else if (photo.url && photo.url.startsWith('/uploads/')) {
      const filename = path.basename(photo.url);
      const fullPath = path.join(UPLOADS_DIR, filename);
      safeUnlink(fullPath);
    }
  }
}

module.exports = {
  UPLOADS_DIR,
  uploadRoomPhotos,
  persistUploadedPhotos,
  cleanupRequestFiles,
  deleteStoredPhotos,
};
