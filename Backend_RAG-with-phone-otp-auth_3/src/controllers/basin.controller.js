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

const SCOPE = baseScope('basins');
const filterCache = createFilterCache();
const FIELD_KEYS = ['collection', 'brand', 'finish'];
const ATTR_KEYS = ['type', 'mounting_type', 'shape', 'tier', 'placement_type', 'tap_hole'];
const LIST_SELECT = 'name sku brand price finish finish_display images collection category source_collection tags';

export const getBasinFilters = async (req, res, next) => {
  try {
    const cached = filterCache.get();
    if (cached) return sendFilterResponse(res, cached);

    const [
      brand, finish, type, mounting_type, shape,
      tier, collection, price,
    ] = await Promise.all([
      fieldDistinct(Product, 'brand', SCOPE),
      fieldDistinct(Product, 'finish', SCOPE),
      attrDistinct(Product, 'type', SCOPE),
      attrDistinct(Product, 'mounting_type', SCOPE),
      attrDistinct(Product, 'shape', SCOPE),
      attrDistinct(Product, 'tier', SCOPE),
      fieldDistinct(Product, 'collection', SCOPE),
      priceRange(Product, SCOPE),
    ]);

    const payload = {
      brand,
      finish,
      type,
      mounting_type: presentationAttrOptions('mounting_type', mounting_type),
      shape,
      tier,
      collection,
      price,
    };
    filterCache.set(payload);
    return sendFilterResponse(res, payload);
  } catch (error) {
    next(error);
  }
};

export const getAllBasins = async (req, res, next) => {
  try {
    const { data: basins, total, page, limit, totalPages } = await listCatalogProducts(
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
      message: 'Basins fetched successfully',
      data: await catalogListResponse(basins), total, page, limit,
      totalPages,
    });
  } catch (error) {
    next(error);
  }
};

export const getBasinById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id))
      return res.status(400).json({ message: 'Invalid basin ID' });
    const basin = await Product.findOne({ _id: id, ...SCOPE }, DETAIL_EXCLUDE).lean();
    if (!basin) return res.status(404).json({ message: 'Basin not found' });
    res.status(200).json({ message: 'Basin fetched successfully', data: await catalogDetailResponse(basin) });
  } catch (error) {
    next(error);
  }
};
