import { v2 as cloudinary } from 'cloudinary';
import dotenv from 'dotenv';

dotenv.config();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const REQUIRED_VARS = ['CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'];
for (const v of REQUIRED_VARS) {
  if (!process.env[v]) throw new Error(`Missing env variable: ${v}`);
}

// ─── Upload single image buffer ───────────────────────────────────────────────

export const uploadImage = (fileBuffer, options = {}) => {
  const { folder = 'products', publicId, format, quality = 'auto' } = options;

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'image',
        quality,
        ...(publicId && { public_id: publicId }),
        ...(format   && { format }),
      },
      (error, result) => {
        if (error) return reject(new Error(`Cloudinary upload failed: ${error.message}`));
        resolve({
          url:      result.secure_url,
          publicId: result.public_id,
          width:    result.width,
          height:   result.height,
          format:   result.format,
        });
      }
    );
    stream.end(fileBuffer);
  });
};

// ─── Upload multiple image buffers concurrently ───────────────────────────────

export const uploadManyImages = async (fileBuffers, options = {}) => {
  if (!fileBuffers || fileBuffers.length === 0) return [];
  return Promise.all(fileBuffers.map((buf) => uploadImage(buf, options)));
};

// ─── Delete single image by public_id ────────────────────────────────────────

export const deleteImage = async (publicId) => {
  if (!publicId) throw new Error('publicId is required');
  const result = await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  if (result.result !== 'ok' && result.result !== 'not found') {
    throw new Error(`Cloudinary delete failed: ${publicId}`);
  }
  return result;
};

// ─── Delete multiple images — safe, won't crash on missing ───────────────────

export const deleteManyImages = async (publicIds = []) => {
  if (publicIds.length === 0) return;
  await Promise.allSettled(publicIds.map((id) => deleteImage(id)));
};

// ─── Extract public_id from a Cloudinary URL ─────────────────────────────────

export const extractPublicId = (url) => {
  if (!url || typeof url !== 'string') return null;
  try {
    const clean = url.split('?')[0];
    const match = clean.match(/\/upload\/(?:v\d+\/)?(.+?)(?:\.\w+)?$/);
    return match ? match[1] : null;
  } catch {
    return null;
  }
};