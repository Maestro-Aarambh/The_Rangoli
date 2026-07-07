/**
 * Unified catalogue endpoints — one controller for every product aisle.
 * Resolves apiSlug → sourceCollection via catalogCategory.service.
 */

import mongoose from 'mongoose';
import Product from '../models/product.model.js';
import { baseScope, DETAIL_EXCLUDE } from '../util/catalog.util.js';
import { catalogListResponse, catalogDetailResponse } from '../util/catalogPricing.util.js';
import {
  attrDistinct,
  createFilterCache,
  fieldDistinct,
  listCatalogProducts,
  presentationAttrOptions,
  priceRange,
  sendFilterResponse,
} from '../util/filter.util.js';
import {
  getCategoryBySlugSync,
  loadCatalogCategories,
} from '../services/catalogCategory.service.js';

const LIST_SELECT =
  'name sku brand price finish finish_display images collection category source_collection tags type material size pressure_rating';

const filterCaches = new Map();

function getFilterCache(slug) {
  if (!filterCaches.has(slug)) {
    filterCaches.set(slug, createFilterCache());
  }
  return filterCaches.get(slug);
}

async function resolveCategory(slug) {
  await loadCatalogCategories();
  return getCategoryBySlugSync(slug);
}

const PRESENTATION_ATTR_KEYS = new Set(['mounting_type', 'trap_type']);

export async function listCatalogCategories(req, res, next) {
  try {
    const categories = await loadCatalogCategories();
    const nav = categories
      .filter((c) => c.navVisible)
      .map(({ id, apiSlug, sourceCollection, label, outcome, route, heroDescription, filterConfig, behaviors }) => ({
        id,
        apiSlug,
        sourceCollection,
        label,
        outcome,
        route,
        heroDescription,
        filterConfig,
        behaviors,
      }));

    return res.json({ data: nav, all: categories });
  } catch (err) {
    next(err);
  }
}

export async function getCatalogFilters(req, res, next) {
  try {
    const category = await resolveCategory(req.params.slug);
    if (!category) {
      return res.status(404).json({ message: 'Catalogue category not found.' });
    }

    const cache = getFilterCache(category.apiSlug);
    const cached = cache.get();
    if (cached) return sendFilterResponse(res, cached);

    const scope = baseScope(category.sourceCollection);
    const payload = {};

    const tasks = [];

    for (const key of category.filterFieldKeys || []) {
      tasks.push(
        fieldDistinct(Product, key, scope).then((values) => {
          payload[key] = values;
        }),
      );
    }

    for (const key of category.filterAttrKeys || []) {
      tasks.push(
        attrDistinct(Product, key, scope).then((values) => {
          payload[key] = PRESENTATION_ATTR_KEYS.has(key)
            ? presentationAttrOptions(key, values)
            : values;
        }),
      );
    }

    const wantsPrice = (category.filterConfig || []).some((f) => f.type === 'range' && f.field === 'price');
    if (wantsPrice) {
      tasks.push(priceRange(Product, scope).then((values) => {
        payload.price = values;
      }));
    }

    await Promise.all(tasks);
    cache.set(payload);
    return sendFilterResponse(res, payload);
  } catch (err) {
    next(err);
  }
}

export async function listCatalogProductsBySlug(req, res, next) {
  try {
    const category = await resolveCategory(req.params.slug);
    if (!category) {
      return res.status(404).json({ message: 'Catalogue category not found.' });
    }

    const { data, total, page, limit, totalPages } = await listCatalogProducts(Product, {
      scope: baseScope(category.sourceCollection),
      reqQuery: req.query,
      fieldKeys: category.filterFieldKeys || [],
      attrKeys: category.filterAttrKeys || [],
      select: LIST_SELECT,
      sortKey: req.query.sort,
      page: req.query.page,
      limit: req.query.limit,
    });

    return res.status(200).json({
      message: `${category.label} fetched successfully`,
      data: await catalogListResponse(data),
      total,
      page,
      limit,
      totalPages,
      category: {
        apiSlug: category.apiSlug,
        label: category.label,
        sourceCollection: category.sourceCollection,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getCatalogProductBySlug(req, res, next) {
  try {
    const category = await resolveCategory(req.params.slug);
    if (!category) {
      return res.status(404).json({ message: 'Catalogue category not found.' });
    }

    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid product ID' });
    }

    const product = await Product.findOne(
      { _id: id, ...baseScope(category.sourceCollection) },
      DETAIL_EXCLUDE,
    ).lean();

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    return res.status(200).json({
      message: 'Product fetched successfully',
      data: await catalogDetailResponse(product),
    });
  } catch (err) {
    next(err);
  }
}
