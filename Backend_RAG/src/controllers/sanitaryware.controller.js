import mongoose from 'mongoose';
import Product from '../models/product.model.js';
import { baseScope, toCatalogList, toCatalogProduct } from '../util/catalog.util.js';
import {
  applyAttributeFilters,
  attrDistinct,
  createFilterCache,
  fieldDistinct,
  presentationAttrOptions,
  priceRange,
  queryParamList,
  sendFilterResponse,
} from '../util/filter.util.js';

const SCOPE = baseScope('sanitarywares');
const filterCache = createFilterCache();

export const getSanitarywaredFilters = async (req, res, next) => {
  try {
    const cached = filterCache.get();
    if (cached) return sendFilterResponse(res, cached);

    const [
      brand, finish, type, mounting_type, trap_type,
      rim_type, flushing_system, collection, price,
    ] = await Promise.all([
      fieldDistinct(Product, 'brand', SCOPE),
      fieldDistinct(Product, 'finish', SCOPE),
      attrDistinct(Product, 'type', SCOPE),
      attrDistinct(Product, 'mounting_type', SCOPE),
      attrDistinct(Product, 'trap_type', SCOPE),
      attrDistinct(Product, 'rim_type', SCOPE),
      attrDistinct(Product, 'flushing_system', SCOPE),
      fieldDistinct(Product, 'collection', SCOPE),
      priceRange(Product, SCOPE),
    ]);

    const payload = {
      brand,
      finish,
      type,
      mounting_type: presentationAttrOptions('mounting_type', mounting_type),
      trap_type,
      rim_type,
      flushing_system,
      collection,
      price,
    };
    filterCache.set(payload);
    return sendFilterResponse(res, payload);
  } catch (error) {
    next(error);
  }
};

export const getAllSanitaryware = async (req, res, next) => {
  try {
    const query = { ...SCOPE };

    if (req.query.collection) query.collection = { $in: queryParamList(req.query.collection) };
    if (req.query.brand)      query.brand      = { $in: queryParamList(req.query.brand) };
    if (req.query.finish)     query.finish     = { $in: queryParamList(req.query.finish) };

    if (req.query.minPrice || req.query.maxPrice) {
      query.price = {};
      if (req.query.minPrice) query.price.$gte = parseFloat(req.query.minPrice);
      if (req.query.maxPrice) query.price.$lte = parseFloat(req.query.maxPrice);
    }

    const attrKeys = ['type', 'mounting_type', 'trap_type', 'rim_type', 'flushing_system', 'seat_cover'];
    applyAttributeFilters(query, req.query, attrKeys);

    if (req.query.tag) query.tags = { $in: queryParamList(req.query.tag) };

    const SORT_MAP = {
      price_asc:  { price: 1,  _id: 1 },
      price_desc: { price: -1, _id: 1 },
      name_asc:   { name: 1,   _id: 1 },
    };
    const sort  = SORT_MAP[req.query.sort] || SORT_MAP.price_asc;
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 16));
    const skip  = (page - 1) * limit;

    const [items, total] = await Promise.all([
      Product.find(query)
        .select('name sku brand price finish finish_display images collection category source_collection tags')
        .sort(sort).skip(skip).limit(limit).lean(),
      Product.countDocuments(query),
    ]);

    res.status(200).json({
      message: 'Sanitaryware fetched successfully',
      data: toCatalogList(items), total, page, limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    next(error);
  }
};

export const getSanitarywaredById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id))
      return res.status(400).json({ message: 'Invalid ID' });
    const item = await Product.findOne({ _id: id, ...SCOPE }).lean();
    if (!item) return res.status(404).json({ message: 'Product not found' });
    res.status(200).json({ message: 'Sanitaryware fetched successfully', data: toCatalogProduct(item) });
  } catch (error) {
    next(error);
  }
};
