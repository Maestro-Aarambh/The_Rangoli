import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, '../../..');
const SYNC_SCRIPT = join(REPO_ROOT, 'showroom-scripts', 'sync_product_rag.py');

/**
 * Run Python RAG sync for one SKU (embedding_text + advisor_context + voyage-4 embed).
 */
export function syncProductRag(sku) {
  const normalized = String(sku || '').trim().toUpperCase();
  if (!normalized) {
    return Promise.reject(new Error('SKU is required for RAG sync'));
  }

  return new Promise((resolve, reject) => {
    const proc = spawn('python', [SYNC_SCRIPT, '--sku', normalized], {
      cwd: join(REPO_ROOT, 'showroom-scripts'),
      env: { ...process.env },
      windowsHide: true,
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (chunk) => { stdout += chunk; });
    proc.stderr.on('data', (chunk) => { stderr += chunk; });

    proc.on('error', (err) => {
      reject(new Error(`Failed to start RAG sync: ${err.message}`));
    });

    proc.on('close', (code) => {
      const line = stdout.trim().split('\n').filter(Boolean).pop() || '';
      try {
        const parsed = JSON.parse(line);
        if (parsed.ok) return resolve(parsed);
        return reject(new Error(parsed.error || 'RAG sync failed'));
      } catch {
        if (code === 0) return resolve({ ok: true, sku: normalized });
        reject(new Error(stderr.trim() || stdout.trim() || `RAG sync exited with code ${code}`));
      }
    });
  });
}
