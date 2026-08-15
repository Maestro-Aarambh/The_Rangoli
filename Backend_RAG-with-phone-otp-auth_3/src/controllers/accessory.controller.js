import mongoose from 'mongoose';
import Product from '../models/product.model.js';
import { baseScope, DETAIL_EXCLUDE } from '../util/catalog.util.js';
import { catalogListResponse, catalogDetailResponse } from '../util/catalogPricing.util.js';
import {
  attrDistinct,
  createFilterCache,
  fieldDistinct,
  listCatalogProducts,
  priceRange,
  sendFilterResponse,
} from '../util/filter.util.js';

const SCOPE = baseScope('accessories');
const filterCache = createFilterCache();
const FIELD_KEYS = ['collection', 'brand', 'finish'];
const ATTR_KEYS = ['type', 'material', 'dimensions', 'length', 'size'];
const LIST_SELECT = 'name sku brand price finish finish_display images collection category source_collection tags';

export const getAccessoryFilters = async (req, res, next) => {
  try {
    const cached = filterCache.get();
    if (cached) return sendFilterResponse(res, cached);

    const [
      brand, finish, type, material, dimensions, length, size, collection, price,
    ] = await Promise.all([
      fieldDistinct(Product, 'brand', SCOPE),
      fieldDistinct(Product, 'finish', SCOPE),
      attrDistinct(Product, 'type', SCOPE),
      attrDistinct(Product, 'material', SCOPE),
      attrDistinct(Product, 'dimensions', SCOPE),
      attrDistinct(Product, 'length', SCOPE),
      attrDistinct(Product, 'size', SCOPE),
      fieldDistinct(Product, 'collection', SCOPE),
      priceRange(Product, SCOPE),
    ]);

    const payload = {
      brand,
      finish,
      type,
      material,
      dimensions,
      length,
      size,
      collection,
      price,
    };
    filterCache.set(payload);
    return sendFilterResponse(res, payload);
  } catch (error) {
    next(error);
  }
};

export const getAllAccessories = async (req, res, next) => {
  try {
    const { data: items, total, page, limit, totalPages } = await listCatalogProducts(
      Product,
      {
        scope: SCOPE,
        reqQuery: req.query,
        fieldKeys: FIELD_KEYS,
        attrKeys: ATTR_KEYS,
        select: LIST_SELECT,
        sortKey: req.query.sort,
        page: req.query.page,
        limit: req.query.limit,
      }
    );

    res.status(200).json({
      message: 'Accessories fetched successfully',
      data: await catalogListResponse(items),
      total,
      page,
      limit,
      totalPages,
    });
  } catch (error) {
    next(error);
  }
};

export const getAccessoryById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid accessory ID' });
    }

    const item = await Product.findOne({ _id: id, ...SCOPE }, DETAIL_EXCLUDE).lean();
    if (!item) return res.status(404).json({ message: 'Accessory not found' });

    res.status(200).json({
      message: 'Accessory fetched successfully',
      data: await catalogDetailResponse(item),
    });
  } catch (error) {
    next(error);
  }
};
