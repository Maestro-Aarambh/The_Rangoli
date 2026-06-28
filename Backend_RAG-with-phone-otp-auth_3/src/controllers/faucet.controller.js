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

const SCOPE = baseScope('faucets');
const filterCache = createFilterCache();
const FIELD_KEYS = ['collection', 'brand', 'finish'];
const ATTR_KEYS = [
  'type', 'handle_type', 'mounting_type', 'body_type', 'configuration',
  'installation_type', 'neck_type', 'flow_type', 'inlet_type',
  'spout_type', 'outlet_type', 'feature',
];
const LIST_SELECT = 'name sku brand price finish finish_display images collection category source_collection tags';

export const getFaucetFilters = async (req, res, next) => {
  try {
    const cached = filterCache.get();
    if (cached) return sendFilterResponse(res, cached);

    const [
      finish, handle_type, type, mounting_type, body_type,
      configuration, brand, collection, price,
    ] = await Promise.all([
      fieldDistinct(Product, 'finish', SCOPE),
      attrDistinct(Product, 'handle_type', SCOPE),
      attrDistinct(Product, 'type', SCOPE),
      attrDistinct(Product, 'mounting_type', SCOPE),
      attrDistinct(Product, 'body_type', SCOPE),
      attrDistinct(Product, 'configuration', SCOPE),
      fieldDistinct(Product, 'brand', SCOPE),
      fieldDistinct(Product, 'collection', SCOPE),
      priceRange(Product, SCOPE),
    ]);

    const payload = {
      finish,
      handle_type,
      type,
      mounting_type: presentationAttrOptions('mounting_type', mounting_type),
      body_type,
      configuration,
      brand,
      collection,
      price,
    };
    filterCache.set(payload);
    return sendFilterResponse(res, payload);
  } catch (error) {
    next(error);
  }
};

export const getAllFaucets = async (req, res, next) => {
  try {
    const { data: faucets, total, page, limit, totalPages } = await listCatalogProducts(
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
      message:    'Faucets fetched successfully',
      data:       await catalogListResponse(faucets),
      total,
      page,
      limit,
      totalPages,
    });
  } catch (error) {
    next(error);
  }
};

export const getFaucetById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid faucet ID' });
    }

    const faucet = await Product.findOne({ _id: id, ...SCOPE }, DETAIL_EXCLUDE).lean();
    if (!faucet) return res.status(404).json({ message: 'Faucet not found' });

    res.set('Cache-Control', 'public, max-age=60');
    res.status(200).json({ message: 'Faucet fetched successfully', data: await catalogDetailResponse(faucet) });
  } catch (error) {
    next(error);
  }
};
