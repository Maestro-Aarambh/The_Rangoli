import mongoose from 'mongoose';
import Faucet from '../models/faucet.model.js';

// ─── GET /faucets/filters ─────────────────────────────────────────────────────

export const getFaucetFilters = async (req, res, next) => {
  try {
    const [mountingType, finish, handle_type, material, brand, collectionname, prices] =
      await Promise.all([
        Faucet.distinct('mountingType'),
        Faucet.distinct('attributes.finish'),
        Faucet.distinct('attributes.handle_type'),
        Faucet.distinct('attributes.material'),
        Faucet.distinct('brand'),
        Faucet.distinct('collectionname'),
        Faucet.find({}, 'price').lean(),
      ]);

    const priceValues = prices.map((p) => p.price).filter(Boolean);

    res.status(200).json({
      mountingType:   mountingType.filter(Boolean),
      finish:         finish.filter(Boolean),
      handle_type:    handle_type.filter(Boolean),
      material:       material.filter(Boolean),
      brand:          brand.filter(Boolean),
      collectionname: collectionname.filter(Boolean),
      price: {
        min: priceValues.length ? Math.min(...priceValues) : 0,
        max: priceValues.length ? Math.max(...priceValues) : 0,
      },
    });
  } catch (error) {
    next(error);
  }
};

// ─── GET /faucets ─────────────────────────────────────────────────────────────

export const getAllFaucets = async (req, res, next) => {
  try {
    const query = {};

    for (const key of ['mountingType', 'collectionname', 'useCaseCategory']) {
      if (req.query[key]) query[key] = { $in: [].concat(req.query[key]) };
    }

    if (req.query.isMixture !== undefined) {
      query.isMixture = req.query.isMixture === 'true';
    }

    if (req.query.minPrice || req.query.maxPrice) {
      query.price = {};
      if (req.query.minPrice) query.price.$gte = parseFloat(req.query.minPrice);
      if (req.query.maxPrice) query.price.$lte = parseFloat(req.query.maxPrice);
    }

    for (const key of [
      'finish', 'material', 'body_type', 'handle_type',
      'handle_configuration', 'spout_design', 'spout_type',
      'diverter_ways', 'valve_cartridge', 'aerator_type',
    ]) {
      if (req.query[key]) query[`attributes.${key}`] = { $in: [].concat(req.query[key]) };
    }

    if (req.query.minHeight || req.query.maxHeight) {
      query['attributes.height_in'] = {};
      if (req.query.minHeight) query['attributes.height_in'].$gte = parseFloat(req.query.minHeight);
      if (req.query.maxHeight) query['attributes.height_in'].$lte = parseFloat(req.query.maxHeight);
    }

    // ─── Pagination ───────────────────────────────────────────────────────
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 16));
    const skip  = (page - 1) * limit;

    const [faucets, total] = await Promise.all([
      Faucet.find(query)
        .select('name sku brand price mountingType images collectionname category useCaseCategory')
        .skip(skip)
        .limit(limit),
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

    const faucet = await Faucet.findById(id);
    if (!faucet) return res.status(404).json({ message: 'Faucet not found' });

    res.status(200).json({ message: 'Faucet fetched successfully', data: faucet });
  } catch (error) {
    next(error);
  }
};