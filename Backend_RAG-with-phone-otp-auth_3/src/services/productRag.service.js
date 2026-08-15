import { spawn } from 'child_process';
import { existsSync, readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, '../../..');
const SYNC_SCRIPT = join(REPO_ROOT, 'showroom-scripts', 'sync_product_rag.py');
const SHOWROOM_ENV = join(REPO_ROOT, 'showroom-scripts', '.env');

function resolvePythonExecutable() {
  const configured = process.env.PYTHON_PATH?.trim();
  if (configured) return configured;

  const unixVenv = join(REPO_ROOT, 'aqua-service', 'venv', 'bin', 'python');
  if (existsSync(unixVenv)) return unixVenv;

  const winVenv = join(REPO_ROOT, 'aqua-service', 'venv', 'Scripts', 'python.exe');
  if (existsSync(winVenv)) return winVenv;

  return process.platform === 'win32' ? 'python' : 'python3';
}

/** Merge showroom-scripts/.env into spawn env (VOYAGE_API_KEY, MONGO_URI, etc.). */
function buildSpawnEnv() {
  const env = { ...process.env };
  if (!existsSync(SHOWROOM_ENV)) return env;

  try {
    const parsed = dotenv.parse(readFileSync(SHOWROOM_ENV));
    for (const [key, value] of Object.entries(parsed)) {
      if (env[key] === undefined || env[key] === '') {
        env[key] = value;
      }
    }
  } catch (err) {
    console.warn('[RAG sync] Could not read showroom-scripts/.env:', err.message);
  }
  return env;
}

/**
 * Run Python RAG sync for one SKU (embedding_text + advisor_context + voyage-4 embed).
 */
export function syncProductRag(sku) {
  const normalized = String(sku || '').trim().toUpperCase();
  if (!normalized) {
    return Promise.reject(new Error('SKU is required for RAG sync'));
  }

  if (!existsSync(SYNC_SCRIPT)) {
    return Promise.reject(
      new Error(`RAG sync script not found at ${SYNC_SCRIPT}`)
    );
  }

  const python = resolvePythonExecutable();

  return new Promise((resolve, reject) => {
    const proc = spawn(python, [SYNC_SCRIPT, '--sku', normalized], {
      cwd: join(REPO_ROOT, 'showroom-scripts'),
      env: buildSpawnEnv(),
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (chunk) => { stdout += chunk; });
    proc.stderr.on('data', (chunk) => { stderr += chunk; });

    proc.on('error', (err) => {
      const hint =
        err.code === 'ENOENT'
          ? ` (tried "${python}" — set PYTHON_PATH in backend .env to your venv python)`
          : '';
      reject(new Error(`Failed to start RAG sync: ${err.message}${hint}`));
    });

    proc.on('close', (code) => {
      const line = stdout.trim().split('\n').filter(Boolean).pop() || '';
      try {
        const parsed = JSON.parse(line);
        if (parsed.ok) return resolve(parsed);
        const msg = parsed.error || stderr.trim() || 'RAG sync failed';
        console.error('[RAG sync] failed', normalized, msg);
        return reject(new Error(msg));
      } catch {
        if (code === 0) return resolve({ ok: true, sku: normalized });
        const detail = stderr.trim() || stdout.trim() || `RAG sync exited with code ${code}`;
        console.error('[RAG sync] failed', normalized, detail);
        reject(new Error(detail));
      }
    });
  });
}
