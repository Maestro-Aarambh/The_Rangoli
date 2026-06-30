import multer from 'multer';

const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_FILE_SIZE_MB   = 5;
const MAX_FILES          = 10;

const imageFileFilter = (_req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`Unsupported file type: ${file.mimetype}. Allowed: jpeg, png, webp, gif`), false);
  }
};

const createUploader = ({ maxFileSizeMb = MAX_FILE_SIZE_MB, maxFiles = MAX_FILES } = {}) =>
  multer({
    storage:    multer.memoryStorage(),
    limits:     { fileSize: maxFileSizeMb * 1024 * 1024, files: maxFiles },
    fileFilter: imageFileFilter,
  });

// ─── Single CSV upload — attaches to req.file ─────────────────────────────────

const CSV_MIME = new Set(['text/csv', 'text/plain', 'application/csv', 'application/vnd.ms-excel']);

const csvFileFilter = (_req, file, cb) => {
  const name = (file.originalname || '').toLowerCase();
  if (CSV_MIME.has(file.mimetype) || name.endsWith('.csv')) {
    cb(null, true);
  } else {
    cb(new Error('Unsupported file type. Upload a .csv file.'), false);
  }
};

export const uploadCsv = (fieldName = 'csv') =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 2 * 1024 * 1024, files: 1 },
    fileFilter: csvFileFilter,
  }).single(fieldName);

// ─── Single image upload — attaches to req.file ───────────────────────────────

export const uploadSingle = (fieldName = 'image') =>
  createUploader().single(fieldName);

// ─── Multiple images upload — attaches to req.files ──────────────────────────

export const uploadMultiple = (fieldName = 'images', maxCount = MAX_FILES) =>
  createUploader({ maxFiles: maxCount }).array(fieldName, maxCount);

// ─── Multiple named fields ────────────────────────────────────────────────────

export const uploadFields = (fields = []) =>
  createUploader().fields(fields);

// ─── Multer error handler — mount in app.js after routes ─────────────────────

export const handleUploadErrors = (err, _req, res, next) => {
  if (err instanceof multer.MulterError) {
    const messages = {
      LIMIT_FILE_SIZE:       'File too large. Max size is 5 MB.',
      LIMIT_FILE_COUNT:      'Too many files uploaded at once.',
      LIMIT_UNEXPECTED_FILE: `Unexpected field: ${err.field}`,
    };
    return res.status(400).json({ message: messages[err.code] || err.message });
  }
  if (err?.message?.startsWith('Unsupported file type')) {
    return res.status(400).json({ message: err.message });
  }
  next(err);
};