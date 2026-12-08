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
  listPrice:      { type: Number, default: 0 },
  effectivePrice: { type: Number, default: 0 },
  /** Showroom unit price at order time — baseline for admin extra discounts. */
  catalogUnitPrice: { type: Number, default: 0 },
  discountPercent:{ type: Number, default: 0 },
  /** Extra admin % off catalog unit price (on top of showroom pricing). */
  adminExtraPercent: { type: Number, default: 0 },
  /** Admin-set final unit price — overrides adminExtraPercent when set. */
  adminUnitPrice:    { type: Number, default: null },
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
  /** Public VerifiedUser.uuid — links order to customer account without phone matching. */
  customerUuid: {
    type: String,
    index: true,
    default: '',
  },
  customer: {
    name:    { type: String, required: true, trim: true },
    phone:   { type: String, required: true, trim: true },
    email:   { type: String, trim: true, lowercase: true, default: '' },
    address: { type: String, trim: true, default: '' },
    notes:   { type: String, trim: true, default: '' },
  },
  items:  { type: [lineItemSchema], required: true },
  subtotal: { type: Number, default: 0 },
  total:  { type: Number, default: 0 },
  /** Extra % off line subtotal before total is finalised. */
  adminOrderDiscountPercent: { type: Number, default: 0 },
  /** Flat ₹ off line subtotal before total is finalised. */
  adminOrderDiscountAmount:  { type: Number, default: 0 },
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

orderSchema.index({ customerUuid: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ 'customer.phone': 1 });

export default mongoose.model('Order', orderSchema, 'orders');
