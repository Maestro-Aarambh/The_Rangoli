/**
 * Registered customers — profile, OTP verification, and order tracking.
 * Collection: RangoliRAG.verified_users
 *
 * `isAdmin` is false for everyone by default. There's no signup flow for it —
 * a user registers normally via phone+OTP, then the owner flips this field
 * directly in MongoDB to promote them. Same login (phone+OTP), just gains
 * access to the admin order-management endpoints once true.
 *
 * `orders[].status` mirrors Order.status for the user dashboard; keep in sync when
 * admin updates an order (PATCH /api/orders/:id).
 */

import mongoose from 'mongoose';

/** Same lifecycle as order.model.js */
export const ORDER_STATUSES = [
  'pending',
  'contacted',
  'in_progress',
  'shipped',
  'closed',
];

/** Orders still in progress from the customer's perspective */
export const ACTIVE_ORDER_STATUSES = [
  'pending',
  'contacted',
  'in_progress',
  'shipped',
];

const userOrderSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    orderUuid: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'pending',
    },
    total: { type: Number, default: 0 },
    itemCount: { type: Number, default: 0 },
    placedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const verifiedUserSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    isAdmin: {
      type: Boolean,
      default: false,
    },
    orders: {
      type: [userOrderSchema],
      default: [],
    },
  },
  { timestamps: true },
);

verifiedUserSchema.index({ email: 1 }, { sparse: true });

verifiedUserSchema.virtual('activeOrders').get(function activeOrders() {
  return (this.orders || []).filter((entry) =>
    ACTIVE_ORDER_STATUSES.includes(entry.status),
  );
});

verifiedUserSchema.set('toJSON', { virtuals: true });
verifiedUserSchema.set('toObject', { virtuals: true });

export default mongoose.model('VerifiedUser', verifiedUserSchema, 'verified_users');
