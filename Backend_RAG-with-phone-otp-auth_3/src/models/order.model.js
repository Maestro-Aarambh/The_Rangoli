/**
 * Order documents — quote requests from the storefront cart.
 * Collection: RangoliRAG.orders
 */

import crypto from 'crypto';
import mongoose from 'mongoose';

const lineItemSchema = new mongoose.Schema({
  sku:        { type: String, required: true },
  name:       { type: String, default: '' },
  price:      { type: Number, default: 0 },
  qty:        { type: Number, default: 1 },
  category:   { type: String, default: '' },
  image:      { type: String, default: '' },
  productId:  { type: String, default: '' },
}, { _id: false });

const orderSchema = new mongoose.Schema({
  uuid: {
    type: String,
    unique: true,
    default: () => crypto.randomUUID(),
  },
  customer: {
    name:    { type: String, required: true, trim: true },
    phone:   { type: String, required: true, trim: true },
    email:   { type: String, trim: true, lowercase: true, default: '' },
    address: { type: String, trim: true, default: '' },
    notes:   { type: String, trim: true, default: '' },
  },
  items:  { type: [lineItemSchema], required: true },
  total:  { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['pending', 'contacted', 'in_progress', 'shipped', 'closed'],
    default: 'pending',
  },
  placedBy: {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'VerifiedUser' },
    name:   { type: String, trim: true, default: '' },
    role:   { type: Number },
  },
}, { timestamps: true });

export default mongoose.model('Order', orderSchema, 'orders');
