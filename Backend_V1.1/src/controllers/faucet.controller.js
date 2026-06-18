import mongoose from 'mongoose';
import Faucet from '../models/faucet.model.js';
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

const filterCache = createFilterCache();

// ─── GET /faucets/filters ─────────────────────────────────────────────────────

export const getFaucetFilters = async (req, res, next) => {
  try {
    const cached = filterCache.get();
    if (cached) return sendFilterResponse(res, cached);

    const [
      finish, handle_type, type, mounting_type, body_type,
      configuration, brand, collection, price,
    ] = await Promise.all([
      fieldDistinct(Faucet, 'finish'),
      attrDistinct(Faucet, 'handle_type'),
      attrDistinct(Faucet, 'type'),
      attrDistinct(Faucet, 'mounting_type'),
      attrDistinct(Faucet, 'body_type'),
      attrDistinct(Faucet, 'configuration'),
      fieldDistinct(Faucet, 'brand'),
      fieldDistinct(Faucet, 'collection'),
      priceRange(Faucet),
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

// ─── GET /faucets ─────────────────────────────────────────────────────────────

export const getAllFaucets = async (req, res, next) => {
  try {
    const query = {};

    // Top-level schema fields
    if (req.query.collection) {
      query.collection = { $in: queryParamList(req.query.collection) };
    }
    if (req.query.brand) {
      query.brand = { $in: queryParamList(req.query.brand) };
    }
    if (req.query.category) {
      query.category = { $in: queryParamList(req.query.category) };
    }
    if (req.query.finish) {
      query.finish = { $in: queryParamList(req.query.finish) };
    }

    // Price range
    if (req.query.minPrice || req.query.maxPrice) {
      query.price = {};
      if (req.query.minPrice) query.price.$gte = parseFloat(req.query.minPrice);
      if (req.query.maxPrice) query.price.$lte = parseFloat(req.query.maxPrice);
    }

    // Attribute filters — use $elemMatch to correctly match k+v pairs
    const attrKeys = [
      'type', 'handle_type', 'mounting_type', 'body_type', 'configuration',
      'installation_type', 'neck_type', 'flow_type', 'inlet_type',
      'spout_type', 'outlet_type', 'feature',
    ];
    applyAttributeFilters(query, req.query, attrKeys);

    // Tag-based filtering
    if (req.query.tag) {
      query.tags = { $in: queryParamList(req.query.tag) };
    }

    // ─── Sort ───────────────────────────────────────────────────────────────
    const SORT_MAP = {
      price_asc:  { price: 1,  _id: 1 },
      price_desc: { price: -1, _id: 1 },
      name_asc:   { name: 1,   _id: 1 },
    };
    const sort = SORT_MAP[req.query.sort] || SORT_MAP.price_asc;

    // ─── Pagination ───────────────────────────────────────────────────────
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 16));
    const skip  = (page - 1) * limit;

    const [faucets, total] = await Promise.all([
      Faucet.find(query)
        .select('name sku brand price finish images collection category tags')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      Faucet.countDocuments(query),
    ]);

    res.status(200).json({
      message:    'Faucets fetched successfully',
      data:       faucets,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    next(error);
  }
};

// ─── GET /faucets/:id ─────────────────────────────────────────────────────────

export const getFaucetById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid faucet ID' });
    }

    const faucet = await Faucet.findById(id).lean();
    if (!faucet) return res.status(404).json({ message: 'Faucet not found' });

    res.set('Cache-Control', 'public, max-age=60');
    res.status(200).json({ message: 'Faucet fetched successfully', data: faucet });
  } catch (error) {
    next(error);
  }
};
