import { v2 as cloudinary } from 'cloudinary';
import dotenv from 'dotenv';

dotenv.config();

function readCloudinaryConfig({ requireSignedCredentials = true } = {}) {
  const cloud_name = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const api_key = process.env.CLOUDINARY_API_KEY?.trim();
  const api_secret = process.env.CLOUDINARY_API_SECRET?.trim();
  const upload_preset = process.env.CLOUDINARY_UPLOAD_PRESET?.trim() || '';

  if (!cloud_name) {
    throw new Error('Missing Cloudinary env: CLOUDINARY_CLOUD_NAME');
  }

  if (requireSignedCredentials) {
    const missing = ['CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'].filter(
      (v) => !process.env[v]?.trim()
    );
    if (missing.length) {
      throw new Error(`Missing Cloudinary env: ${missing.join(', ')}`);
    }
  }

  return { cloud_name, api_key, api_secret, upload_preset };
}

function configureCloudinary({ signed = true } = {}) {
  const cfg = readCloudinaryConfig({ requireSignedCredentials: signed });
  cloudinary.config(
    signed
      ? { cloud_name: cfg.cloud_name, api_key: cfg.api_key, api_secret: cfg.api_secret }
      : { cloud_name: cfg.cloud_name }
  );
  return cfg;
}

function formatUploadError(error, { mode = 'signed' } = {}) {
  const code = error?.http_code || error?.error?.http_code;
  const msg = error?.message || String(error);

  if (code === 403) {
    if (mode === 'unsigned') {
      return (
        'Cloudinary unsigned upload forbidden (403). Check CLOUDINARY_UPLOAD_PRESET in .env: ' +
        'the preset must exist, be set to Signing Mode = Unsigned, and allow uploads to your folder.'
      );
    }
    return (
      'Cloudinary upload forbidden (403). Your API key can connect but is not allowed to upload. ' +
      'In Cloudinary Console → Settings → API Keys → open your key → Permissions, enable Upload ' +
      '(e.g. on folder products/*). Alternatively create an unsigned upload preset ' +
      '(Settings → Upload → Add upload preset, Signing Mode: Unsigned, folder: products) and set ' +
      'CLOUDINARY_UPLOAD_PRESET=<preset-name> in Backend .env, then restart the server.'
    );
  }
  if (code === 401) {
    return 'Cloudinary authentication failed (401). API key or secret is incorrect.';
  }
  return `Cloudinary upload failed: ${msg}${code ? ` (${code})` : ''}`;
}

// ─── Upload single image buffer ───────────────────────────────────────────────

export const uploadImage = async (fileBuffer, options = {}) => {
  const { folder = 'products', publicId, format, quality = 'auto', mimeType = 'image/png' } = options;

  if (!fileBuffer?.length) {
    throw new Error('Empty image buffer');
  }

  const preset = process.env.CLOUDINARY_UPLOAD_PRESET?.trim();
  const mode = preset ? 'unsigned' : 'signed';
  configureCloudinary({ signed: mode === 'signed' });

  const dataUri = `data:${mimeType};base64,${fileBuffer.toString('base64')}`;
  const uploadOptions = {
    folder,
    resource_type: 'image',
    quality,
    ...(publicId && { public_id: publicId }),
    ...(format && { format }),
    ...(preset
      ? { upload_preset: preset }
      : { overwrite: true, invalidate: true }),
  };

  try {
    const result = await cloudinary.uploader.upload(dataUri, uploadOptions);
    return {
      url: result.secure_url,
      publicId: result.public_id,
      width: result.width,
      height: result.height,
      format: result.format,
    };
  } catch (error) {
    throw new Error(formatUploadError(error, { mode }));
  }
};

// ─── Upload multiple image buffers concurrently ───────────────────────────────

export const uploadManyImages = async (fileBuffers, options = {}) => {
  if (!fileBuffers?.length) return [];
  return Promise.all(fileBuffers.map((buf) => uploadImage(buf, options)));
};

// ─── Delete single image by public_id ────────────────────────────────────────

export const deleteImage = async (publicId) => {
  configureCloudinary({ signed: true });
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

/** Verify credentials without uploading (for diagnostics). */
export async function pingCloudinary() {
  configureCloudinary({ signed: true });
  const { cloud_name, upload_preset } = readCloudinaryConfig();
  await cloudinary.api.ping();
  return { ok: true, cloud_name, uploadMode: upload_preset ? 'unsigned-preset' : 'signed-api-key' };
}
