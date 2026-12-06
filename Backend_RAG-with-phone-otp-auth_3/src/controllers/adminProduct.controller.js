import Product from '../models/product.model.js';
import ProductChangeLog from '../models/productChangeLog.model.js';
import { syncProductRag } from '../services/productRag.service.js';
import { uploadImage } from '../services/cloudinary.service.js';
import { canonicalizeBrand } from '../util/brand.util.js';
import {
  getSourceCollectionsForAdmin,
  getSpecFieldsMap,
  loadCatalogCategories,
} from '../services/catalogCategory.service.js';
import {
  buildProductDocument,
  getValidSources,
  normalizeSku,
  productForAdminResponse,
  resolveProductImages,
  snapshotProduct,
  validateProductInput,
} from '../util/productCatalog.util.js';
import { hasRagRelevantChanges } from '../util/productRag.util.js';
import { invalidateAllCatalogFilterCaches } from '../util/filter.util.js';
import {
  buildCsvTemplateContent,
  bulkCsvTemplateBySource,
  validateBulkCsv,
} from '../util/productCsv.util.js';

async function uploadFilesToCloudinary(files, sku, sourceCollection) {
  if (!files?.length) return [];
  const folder = `products/${sourceCollection || 'faucets'}`;
  const uploads = await Promise.all(
    files.map((file, i) =>
      uploadImage(file.buffer, {
        folder,
        publicId: `${normalizeSku(sku)}-${Date.now()}-${i}`,
        mimeType: file.mimetype || 'image/jpeg',
      })
    )
  );
  return uploads.map((u) => u.url);
}
import { escapeRegex } from '../util/search.util.js';

function serializeChangeLog(doc) {
  const d = doc.toObject ? doc.toObject() : doc;
  return {
    id: String(d._id),
    action: d.action,
    sku: d.sku,
    source_collection: d.source_collection,
    note: d.note || '',
    reverted: Boolean(d.reverted),
    revertedAt: d.revertedAt,
    ragStatus: d.ragStatus,
    ragError: d.ragError || null,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
    hasSnapshotBefore: Boolean(d.snapshotBefore),
    hasSnapshotAfter: Boolean(d.snapshotAfter),
  };
}

async function runRagSync(changeLogId, sku) {
  try {
    await syncProductRag(sku);
    await ProductChangeLog.updateOne(
      { _id: changeLogId },
      { $set: { ragStatus: 'ready', ragError: null } }
    );
    return { ragStatus: 'ready' };
  } catch (err) {
    await ProductChangeLog.updateOne(
      { _id: changeLogId },
      { $set: { ragStatus: 'failed', ragError: err.message?.slice(0, 500) || 'RAG sync failed' } }
    );
    await Product.updateOne(
      { sku: normalizeSku(sku) },
      {
        $set: {
          rag_sync_status: 'failed',
          rag_sync_error: err.message?.slice(0, 500) || 'RAG sync failed',
        },
      }
    );
    return { ragStatus: 'failed', ragError: err.message };
  }
}

export async function getProductMeta(req, res, next) {
  try {
    await loadCatalogCategories();
    return res.json({
      sourceCollections: getSourceCollectionsForAdmin(),
      specFields: getSpecFieldsMap(),
      bulkCsvColumns: bulkCsvTemplateBySource(),
    });
  } catch (err) {
    next(err);
  }
}

export async function downloadBulkCsvTemplate(req, res, next) {
  try {
    const source = (req.query.source_collection || '').trim();
    if (!getValidSources().has(source)) {
      return res.status(400).json({ message: 'Valid source_collection query parameter is required.' });
    }
    const csv = buildCsvTemplateContent(source);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${source}-products-template.csv"`
    );
    return res.send(`\uFEFF${csv}`);
  } catch (err) {
    next(err);
  }
}

export async function bulkUploadProductsCsv(req, res, next) {
  try {
    const source = (req.body?.source_collection || req.query?.source_collection || '').trim();
    if (!getValidSources().has(source)) {
      return res.status(400).json({ message: 'source_collection is required (aisle for this upload).' });
    }

    const file = req.file;
    if (!file?.buffer?.length) {
      return res.status(400).json({ message: 'CSV file is required (field name: csv).' });
    }

    const text = file.buffer.toString('utf8');
    const validation = validateBulkCsv(text, source);

    if (!validation.ok) {
      return res.status(400).json({
        message: 'CSV validation failed.',
        errors: validation.errors,
      });
    }

    const rowErrors = validation.rows.filter((r) => r.errors.length);
    if (rowErrors.length) {
      return res.status(400).json({
        message: 'Some rows have invalid data. Fix the CSV and try again.',
        rowErrors: rowErrors.map((r) => ({
          line: r.line,
          sku: r.sku,
          errors: r.errors,
        })),
      });
    }

    const skus = validation.rows.map((r) => normalizeSku(r.body.sku));
    const dupInFile = skus.filter((s, i) => skus.indexOf(s) !== i);
    if (dupInFile.length) {
      return res.status(400).json({
        message: `Duplicate SKU(s) in CSV: ${[...new Set(dupInFile)].join(', ')}`,
      });
    }

    const existingDocs = await Product.find({ sku: { $in: skus } }).lean();
    const existingBySku = new Map(existingDocs.map((d) => [d.sku, d]));

    const note = req.body?.note?.trim() || `Bulk CSV upload (${source})`;
    const results = [];
    const brandCache = new Map();

    for (const row of validation.rows) {
      const existing = existingBySku.get(normalizeSku(row.body.sku));
      const rowBody = {
        ...row.body,
        brand: await canonicalizeBrand(row.body.brand, brandCache),
      };
      const payload = buildProductDocument(rowBody, existing || null);
      const sku = payload.sku;

      try {
        if (existing) {
          const before = snapshotProduct(existing);
          const ragNeeded = hasRagRelevantChanges(before, payload);
          const updateDoc = { ...payload };
          if (ragNeeded) {
            updateDoc.rag_sync_status = 'pending';
          }

          await Product.updateOne({ _id: existing._id }, { $set: updateDoc });
          const updated = await Product.findById(existing._id).lean();

          const changeLog = await ProductChangeLog.create({
            action: 'update',
            sku,
            source_collection: source,
            snapshotBefore: before,
            snapshotAfter: snapshotProduct(updated),
            createdBy: req.user?._id || null,
            note,
            ragStatus: ragNeeded ? 'pending' : 'skipped',
          });

          let rag = { ragStatus: 'skipped' };
          if (ragNeeded) {
            rag = await runRagSync(changeLog._id, sku);
          }

          results.push({
            line: row.line,
            sku,
            action: 'updated',
            ok: rag.ragStatus !== 'failed',
            ragStatus: rag.ragStatus,
            ragError: rag.ragError || null,
          });
        } else {
          const created = await Product.create({
            ...payload,
            rag_sync_status: 'pending',
          });

          const changeLog = await ProductChangeLog.create({
            action: 'create',
            sku,
            source_collection: source,
            snapshotBefore: null,
            snapshotAfter: snapshotProduct(created),
            createdBy: req.user?._id || null,
            note,
            ragStatus: 'pending',
          });

          const rag = await runRagSync(changeLog._id, sku);
          results.push({
            line: row.line,
            sku,
            action: 'created',
            ok: rag.ragStatus === 'ready',
            ragStatus: rag.ragStatus,
            ragError: rag.ragError || null,
          });
        }
      } catch (err) {
        results.push({
          line: row.line,
          sku,
          action: existing ? 'updated' : 'created',
          ok: false,
          ragStatus: 'failed',
          ragError: err.message?.slice(0, 200) || 'Save failed',
        });
      }
    }

    invalidateAllCatalogFilterCaches();

    const created = results.filter((r) => r.action === 'created' && r.ok).length;
    const updated = results.filter((r) => r.action === 'updated' && r.ok).length;
    const failed = results.filter((r) => !r.ok).length;

    return res.status(created + updated ? 201 : 207).json({
      message: `Bulk upload finished: ${created} created, ${updated} updated, ${failed} failed.`,
      source_collection: source,
      total: results.length,
      created,
      updated,
      failed,
      results,
    });
  } catch (err) {
    next(err);
  }
}

export async function listProductChanges(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;
    const skuFilter = req.query.sku?.trim();

    const filter = {};
    if (skuFilter) filter.sku = normalizeSku(skuFilter);
    if (req.query.reverted === 'false') filter.reverted = false;

    const [logs, total] = await Promise.all([
      ProductChangeLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      ProductChangeLog.countDocuments(filter),
    ]);

    return res.json({
      changes: logs.map(serializeChangeLog),
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

export async function getProductBySku(req, res, next) {
  try {
    const sku = normalizeSku(req.params.sku);
    const doc = await Product.findOne({ sku }).lean();
    if (!doc) return res.status(404).json({ message: 'Product not found.' });
    return res.json({ product: productForAdminResponse(doc) });
  } catch (err) {
    next(err);
  }
}

export async function searchAdminCatalogProducts(req, res, next) {
  try {
    const q = (req.query.search || '').trim();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ sku: rx }, { name: rx }, { brand: rx }, { collection: rx }];
    }

    const [docs, total] = await Promise.all([
      Product.find(filter)
        .select('sku name brand price source_collection collection finish_display rag_sync_status is_visible images createdAt updatedAt')
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
    ]);

    return res.json({
      products: docs,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

export async function createProduct(req, res, next) {
  try {
    const { errors, price } = validateProductInput(req.body);
    if (errors.length) return res.status(400).json({ message: errors.join(' ') });

    const brand = await canonicalizeBrand(req.body.brand);
    const payload = buildProductDocument({ ...req.body, brand, price });
    const sku = payload.sku;

    const existing = await Product.findOne({ sku }).lean();
    if (existing) {
      return res.status(409).json({ message: `SKU ${sku} already exists.` });
    }

    const uploadedUrls = await uploadFilesToCloudinary(
      req.files,
      sku,
      payload.source_collection
    );
    const imageUrls = [
      ...resolveProductImages(req.body, null),
      ...uploadedUrls,
    ];

    const created = await Product.create({
      ...payload,
      images: imageUrls,
      rag_sync_status: 'pending',
    });

    const changeLog = await ProductChangeLog.create({
      action: 'create',
      sku,
      source_collection: payload.source_collection,
      snapshotBefore: null,
      snapshotAfter: snapshotProduct(created),
      createdBy: req.user?._id || null,
      note: req.body.note?.trim() || '',
      ragStatus: 'pending',
    });

    const rag = await runRagSync(changeLog._id, sku);
    const fresh = await Product.findById(created._id).lean();

    invalidateAllCatalogFilterCaches();

    const ragFailed = rag.ragStatus === 'failed';
    return res.status(ragFailed ? 207 : 201).json({
      message: uploadedUrls.length
        ? `Product created with ${uploadedUrls.length} image(s).`
        : 'Product created.',
      product: productForAdminResponse(fresh),
      changeLogId: String(changeLog._id),
      imagesUploaded: uploadedUrls.length,
      ...rag,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateProduct(req, res, next) {
  try {
    const sku = normalizeSku(req.params.sku);
    const existing = await Product.findOne({ sku });
    if (!existing) return res.status(404).json({ message: 'Product not found.' });

    const { errors, price } = validateProductInput(
      { ...existing.toObject(), ...req.body },
      { partial: true }
    );
    if (errors.length) return res.status(400).json({ message: errors.join(' ') });

    const before = snapshotProduct(existing);
    const existingPlain = existing.toObject();
    const body = req.body.brand !== undefined
      ? { ...req.body, brand: await canonicalizeBrand(req.body.brand) }
      : req.body;
    const payload = buildProductDocument(
      price != null ? { ...body, price } : body,
      existingPlain
    );

    const uploadedUrls = await uploadFilesToCloudinary(
      req.files,
      sku,
      payload.source_collection || existing.source_collection
    );

    const imageUrls = [
      ...resolveProductImages(req.body, existingPlain),
      ...uploadedUrls,
    ];

    const afterPayload = { ...payload, images: imageUrls };
    const ragNeeded = hasRagRelevantChanges(before, afterPayload);
    if (ragNeeded) {
      afterPayload.rag_sync_status = 'pending';
    }
    existing.set(afterPayload);
    await existing.save();

    const after = snapshotProduct(existing);

    const changeLog = await ProductChangeLog.create({
      action: 'update',
      sku,
      source_collection: after.source_collection,
      snapshotBefore: before,
      snapshotAfter: after,
      createdBy: req.user?._id || null,
      note: req.body.note?.trim() || '',
      ragStatus: ragNeeded ? 'pending' : 'skipped',
    });

    let rag;
    if (ragNeeded) {
      rag = await runRagSync(changeLog._id, sku);
    } else {
      rag = { ragStatus: 'skipped' };
    }
    const fresh = await Product.findById(existing._id).lean();

    invalidateAllCatalogFilterCaches();

    const imgPart = uploadedUrls.length
      ? `${uploadedUrls.length} image(s) uploaded. `
      : '';
    const ragPart = ragNeeded
      ? ''
      : 'RAG sync skipped (no search-relevant fields changed).';

    return res.json({
      message: `Product updated. ${imgPart}${ragPart}`.trim(),
      product: productForAdminResponse(fresh),
      changeLogId: String(changeLog._id),
      imagesUploaded: uploadedUrls.length,
      ragSkipped: !ragNeeded,
      ...rag,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteProduct(req, res, next) {
  try {
    const sku = normalizeSku(req.params.sku);
    const existing = await Product.findOne({ sku });
    if (!existing) return res.status(404).json({ message: 'Product not found.' });

    const before = snapshotProduct(existing);
    await Product.deleteOne({ _id: existing._id });

    invalidateAllCatalogFilterCaches();

    const changeLog = await ProductChangeLog.create({
      action: 'delete',
      sku,
      source_collection: before.source_collection,
      snapshotBefore: before,
      snapshotAfter: null,
      createdBy: req.user?._id || null,
      note: req.body?.note?.trim() || '',
      ragStatus: 'skipped',
    });

    return res.json({
      message: 'Product deleted. Revert this change to restore.',
      changeLogId: String(changeLog._id),
    });
  } catch (err) {
    next(err);
  }
}

export async function revertProductChange(req, res, next) {
  try {
    const log = await ProductChangeLog.findById(req.params.id);
    if (!log) return res.status(404).json({ message: 'Change log not found.' });
    if (log.reverted) {
      return res.status(400).json({ message: 'This change was already reverted.' });
    }

    const sku = normalizeSku(log.sku);

    if (log.action === 'create') {
      await Product.deleteOne({ sku });
    } else if (log.action === 'update') {
      if (!log.snapshotBefore) {
        return res.status(400).json({ message: 'No snapshot available to revert this update.' });
      }
      const snap = { ...log.snapshotBefore };
      delete snap.__v;
      await Product.findOneAndReplace({ sku }, { ...snap, sku }, { upsert: true });
    } else if (log.action === 'delete') {
      if (!log.snapshotBefore) {
        return res.status(400).json({ message: 'No snapshot available to restore deleted product.' });
      }
      const snap = { ...log.snapshotBefore };
      delete snap._id;
      const exists = await Product.findOne({ sku });
      if (exists) {
        return res.status(409).json({
          message: `SKU ${sku} exists again — resolve conflict before reverting delete.`,
        });
      }
      await Product.create(snap);
    }

    log.reverted = true;
    log.revertedAt = new Date();
    await log.save();

    let rag = { ragStatus: 'skipped' };
    if (log.action !== 'delete') {
      rag = await runRagSync(log._id, sku);
    } else {
      await ProductChangeLog.updateOne(
        { _id: log._id },
        { $set: { ragStatus: 'ready' } }
      );
      rag = { ragStatus: 'ready' };
    }

    const product = await Product.findOne({ sku }).lean();

    invalidateAllCatalogFilterCaches();

    return res.json({
      message: `Reverted ${log.action} for SKU ${sku}.`,
      changeLog: serializeChangeLog(log),
      product: product ? productForAdminResponse(product) : null,
      ...rag,
    });
  } catch (err) {
    next(err);
  }
}

export async function retryProductRagSync(req, res, next) {
  try {
    const sku = normalizeSku(req.params.sku);
    const doc = await Product.findOne({ sku });
    if (!doc) return res.status(404).json({ message: 'Product not found.' });

    const changeLog = await ProductChangeLog.create({
      action: 'update',
      sku,
      source_collection: doc.source_collection,
      snapshotBefore: snapshotProduct(doc),
      snapshotAfter: snapshotProduct(doc),
      createdBy: req.user?._id || null,
      note: 'Manual RAG re-sync',
      ragStatus: 'pending',
    });

    const rag = await runRagSync(changeLog._id, sku);
    const fresh = await Product.findOne({ sku }).lean();

    return res.json({
      message: 'RAG sync retried.',
      product: productForAdminResponse(fresh),
      changeLogId: String(changeLog._id),
      ...rag,
    });
  } catch (err) {
    next(err);
  }
}

export async function uploadProductImages(req, res, next) {
  try {
    const sku = normalizeSku(req.params.sku);
    const doc = await Product.findOne({ sku });
    if (!doc) return res.status(404).json({ message: 'Product not found.' });

    const files = req.files || [];
    if (!files.length) {
      return res.status(400).json({ message: 'No images uploaded.' });
    }

    const urls = await uploadFilesToCloudinary(files, sku, doc.source_collection);
    const before = snapshotProduct(doc);
    doc.images = [...(doc.images || []), ...urls];
    await doc.save();

    await ProductChangeLog.create({
      action: 'update',
      sku,
      source_collection: doc.source_collection,
      snapshotBefore: before,
      snapshotAfter: snapshotProduct(doc),
      createdBy: req.user?._id || null,
      note: `Added ${urls.length} image(s)`,
      ragStatus: 'skipped',
    });

    return res.json({
      message: 'Images uploaded.',
      images: doc.images,
      product: productForAdminResponse(doc),
    });
  } catch (err) {
    next(err);
  }
}