import mongoose from 'mongoose';
import Faucet from '../models/faucet.model.js';
import {
  uploadManyImages,
  deleteManyImages,
  extractPublicId,
} from '../services/cloudinary.service.js';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const getBuffersFromFiles  = (files = []) => files.map((f) => f.buffer);
const getPublicIdsFromUrls = (urls  = []) => urls.map(extractPublicId).filter(Boolean);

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

    const faucets = await Faucet.find(query).select(
      'name sku brand price mountingType images collectionname category useCaseCategory'
    );

    res.status(200).json({
      message:        'Faucets fetched successfully',
      count:          faucets.length,
      filtersApplied: query,
      data:           faucets,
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

// ─── POST /faucets ────────────────────────────────────────────────────────────

export const createFaucet = async (req, res, next) => {
  try {
    const uploadResults = await uploadManyImages(
      getBuffersFromFiles(req.files || []),
      { folder: 'products/faucets' }
    );

    const faucet = await Faucet.create({
      ...req.body,
      images: uploadResults.map((r) => r.url),
    });

    res.status(201).json({ message: 'Faucet created successfully', data: faucet });
  } catch (error) {
    next(error);
  }
};

// ─── PATCH /faucets/:id ───────────────────────────────────────────────────────

export const updateFaucet = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid faucet ID' });
    }

    const existing = await Faucet.findById(id);
    if (!existing) return res.status(404).json({ message: 'Faucet not found' });

    let imageUrls = existing.images;

    const files = req.files || [];
    if (files.length > 0) {
      await deleteManyImages(getPublicIdsFromUrls(existing.images));
      const uploadResults = await uploadManyImages(
        getBuffersFromFiles(files),
        { folder: 'products/faucets' }
      );
      imageUrls = uploadResults.map((r) => r.url);
    }

    const updated = await Faucet.findByIdAndUpdate(
      id,
      { ...req.body, images: imageUrls },
      { new: true, runValidators: true }
    );

    res.status(200).json({ message: 'Faucet updated successfully', data: updated });
  } catch (error) {
    next(error);
  }
};

// ─── DELETE /faucets/:id ──────────────────────────────────────────────────────

export const deleteFaucet = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid faucet ID' });
    }

    const faucet = await Faucet.findById(id);
    if (!faucet) return res.status(404).json({ message: 'Faucet not found' });

    await deleteManyImages(getPublicIdsFromUrls(faucet.images));
    await faucet.deleteOne();

    res.status(200).json({ message: 'Faucet deleted successfully' });
  } catch (error) {
    next(error);
  }
};