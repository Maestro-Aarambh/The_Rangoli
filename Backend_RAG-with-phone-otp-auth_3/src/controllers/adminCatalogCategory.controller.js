import CatalogCategory from '../models/catalogCategory.model.js';
import Product from '../models/product.model.js';
import {
  assertUniqueCategoryFields,
  deriveFilterKeysFromConfig,
  invalidateCatalogCategoryCache,
  loadAllCatalogCategoriesAdmin,
  loadCatalogCategories,
  serializeCategory,
  validateCatalogSlug,
} from '../services/catalogCategory.service.js';

function normalizePayload(body) {
  const apiSlug = String(body.apiSlug || '').trim().toLowerCase();
  const sourceCollection = String(body.sourceCollection || apiSlug).trim();

  const slugError = validateCatalogSlug(apiSlug);
  if (slugError) throw new Error(slugError);

  if (!sourceCollection) throw new Error('source_collection is required.');
  if (!/^[a-z][a-z0-9_]*$/.test(sourceCollection)) {
    throw new Error('source_collection must be lowercase letters, numbers, and underscores.');
  }

  const filterConfig = Array.isArray(body.filterConfig) ? body.filterConfig : [];
  const derived = deriveFilterKeysFromConfig(filterConfig);

  return {
    apiSlug,
    sourceCollection,
    label: String(body.label || '').trim(),
    outcome: String(body.outcome || '').trim(),
    heroDescription: String(body.heroDescription || '').trim(),
    navOrder: Number(body.navOrder) || 0,
    navVisible: body.navVisible !== false,
    active: body.active !== false,
    filterConfig,
    filterFieldKeys: body.filterFieldKeys?.length ? body.filterFieldKeys : derived.filterFieldKeys,
    filterAttrKeys: body.filterAttrKeys?.length ? body.filterAttrKeys : derived.filterAttrKeys,
    specFields: Array.isArray(body.specFields) ? body.specFields : [],
    productTypes: Array.isArray(body.productTypes) ? body.productTypes : [],
    behaviors: {
      hideFinish: Boolean(body.behaviors?.hideFinish),
      hideCollection: Boolean(body.behaviors?.hideCollection),
      cardSubtitleField: body.behaviors?.cardSubtitleField || 'collection',
    },
  };
}

export async function listAdminCatalogCategories(req, res, next) {
  try {
    const data = await loadAllCatalogCategoriesAdmin({ force: true });
    return res.json({ data });
  } catch (err) {
    next(err);
  }
}

export async function createCatalogCategory(req, res, next) {
  try {
    const payload = normalizePayload(req.body);
    if (!payload.label) return res.status(400).json({ message: 'label is required.' });

    await assertUniqueCategoryFields(payload);

    const created = await CatalogCategory.create(payload);
    invalidateCatalogCategoryCache();
    await loadCatalogCategories({ force: true });

    return res.status(201).json({
      message: 'Catalogue category created.',
      data: serializeCategory(created),
    });
  } catch (err) {
    if (err.message) return res.status(400).json({ message: err.message });
    next(err);
  }
}

export async function updateCatalogCategory(req, res, next) {
  try {
    const existing = await CatalogCategory.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Category not found.' });

    const payload = normalizePayload({ ...existing.toObject(), ...req.body });
    if (!payload.label) return res.status(400).json({ message: 'label is required.' });

    await assertUniqueCategoryFields(payload, { excludeId: existing._id });

    const productCount = await Product.countDocuments({
      source_collection: existing.sourceCollection,
    });
    if (
      payload.sourceCollection !== existing.sourceCollection
      && productCount > 0
    ) {
      return res.status(400).json({
        message: `Cannot rename source_collection — ${productCount} products still use "${existing.sourceCollection}".`,
      });
    }

    Object.assign(existing, payload);
    await existing.save();

    invalidateCatalogCategoryCache();
    await loadCatalogCategories({ force: true });

    return res.json({
      message: 'Catalogue category updated.',
      data: serializeCategory(existing),
    });
  } catch (err) {
    if (err.message) return res.status(400).json({ message: err.message });
    next(err);
  }
}

export async function deleteCatalogCategory(req, res, next) {
  try {
    const existing = await CatalogCategory.findById(req.params.id);
    if (!existing) return res.status(404).json({ message: 'Category not found.' });

    const productCount = await Product.countDocuments({
      source_collection: existing.sourceCollection,
    });
    if (productCount > 0) {
      return res.status(400).json({
        message: `Cannot delete — ${productCount} products are in "${existing.label}". Hide it instead.`,
      });
    }

    await existing.deleteOne();
    invalidateCatalogCategoryCache();
    await loadCatalogCategories({ force: true });

    return res.json({ message: 'Catalogue category deleted.' });
  } catch (err) {
    next(err);
  }
}
