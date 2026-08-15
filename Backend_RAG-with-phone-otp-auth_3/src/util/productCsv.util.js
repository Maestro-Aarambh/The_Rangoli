/**
 * CSV bulk import — columns mirror admin single-product create fields.
 */

import { SPEC_FIELDS, SOURCE_COLLECTIONS, validateProductInput } from './productCatalog.util.js';

const BASE_COLUMNS = [
  'sku',
  'name',
  'brand',
  'type',
  'finish',
  'price',
  'collection',
  'description',
  'images',
];

const MAX_BULK_ROWS = 200;

/** Required columns for every aisle (source_collection comes from upload form). */
export const BULK_CSV_REQUIRED = ['sku', 'name', 'brand', 'price'];

const PIPES_OMIT_COLUMNS = new Set(['collection', 'finish']);

function baseColumnsForSource(source) {
  if (source === 'pipes') {
    return BASE_COLUMNS.filter((c) => !PIPES_OMIT_COLUMNS.has(c));
  }
  return BASE_COLUMNS;
}

export function bulkCsvColumnsForSource(source) {
  const spec = SPEC_FIELDS[source] || [];
  return [...baseColumnsForSource(source), ...spec];
}

export function bulkCsvTemplateBySource() {
  const out = {};
  for (const { value } of SOURCE_COLLECTIONS) {
    out[value] = bulkCsvColumnsForSource(value);
  }
  return out;
}

function parseCsvLine(line) {
  const fields = [];
  let cur = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields.map((f) => f.trim());
}

export function parseCsvText(text) {
  const raw = String(text || '').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) {
    return { headers: [], rows: [] };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
  const rows = [];

  for (let i = 1; i < lines.length; i += 1) {
    const values = parseCsvLine(lines[i]);
    if (values.every((v) => !v.trim())) continue;
    const row = {};
    headers.forEach((key, idx) => {
      if (key) row[key] = values[idx] ?? '';
    });
    row.__line = i + 1;
    rows.push(row);
  }

  return { headers, rows };
}

function normalizeHeaderMap(headers, allowedColumns) {
  const allowed = new Set(allowedColumns.map((c) => c.toLowerCase()));
  const unknown = headers.filter((h) => h && !allowed.has(h));
  const missingRequired = BULK_CSV_REQUIRED.filter((c) => !headers.includes(c));
  return { unknown, missingRequired };
}

export function csvRowToProductBody(row, sourceCollection) {
  const allowed = bulkCsvColumnsForSource(sourceCollection);
  const body = { source_collection: sourceCollection };

  for (const col of allowed) {
    const val = row[col];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      body[col] = String(val).trim();
    }
  }

  if (sourceCollection === 'pipes' && !body.finish) {
    body.finish = 'N/A';
  } else if (!body.finish) {
    body.finish = 'Chrome';
  }

  return body;
}

export function validateBulkCsv(text, sourceCollection) {
  const errors = [];
  if (!SOURCE_COLLECTIONS.some((s) => s.value === sourceCollection)) {
    return { ok: false, errors: ['Invalid source_collection.'], rows: [] };
  }

  const { headers, rows } = parseCsvText(text);
  if (!headers.length) {
    return { ok: false, errors: ['CSV is empty or missing a header row.'], rows: [] };
  }

  const allowed = bulkCsvColumnsForSource(sourceCollection);
  const { unknown, missingRequired } = normalizeHeaderMap(headers, allowed);

  if (missingRequired.length) {
    errors.push(`Missing required column(s): ${missingRequired.join(', ')}`);
  }
  if (unknown.length) {
    errors.push(`Unknown column(s) for this aisle: ${unknown.join(', ')}`);
  }
  if (!rows.length) {
    errors.push('No data rows found below the header.');
  }
  if (rows.length > MAX_BULK_ROWS) {
    errors.push(`Maximum ${MAX_BULK_ROWS} rows per upload (found ${rows.length}).`);
  }

  const validatedRows = [];
  for (const row of rows) {
    const body = csvRowToProductBody(row, sourceCollection);
    const { errors: rowErrors } = validateProductInput(body);
    validatedRows.push({
      line: row.__line,
      sku: body.sku || '',
      body,
      errors: rowErrors,
    });
  }

  return {
    ok: errors.length === 0,
    errors,
    rows: validatedRows,
    headers,
  };
}

export function buildCsvTemplateContent(sourceCollection) {
  const cols = bulkCsvColumnsForSource(sourceCollection);
  return `${cols.join(',')}\n`;
}

export { MAX_BULK_ROWS, BASE_COLUMNS };
