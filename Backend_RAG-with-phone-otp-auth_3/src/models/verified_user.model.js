/**
 * Registered customers — profile, OTP verification, and order tracking.
 * Collection: RangoliRAG.verified_users
 *
 * `role` defaults to 3 (user). Admin (1) and employee (2) are assigned only
 * directly in MongoDB — no signup or profile API can change role.
 * Legacy `isAdmin: true` is migrated to role 1 on server startup.
 *
 * `orders` stores public order UUIDs only — load line items, status, and totals
 * from the orders collection.
 */

import mongoose from 'mongoose';
import crypto from 'crypto';
import { ROLE_IDS, ROLE_USER } from '../config/roles.js';

/** Orders still in progress from the customer's perspective */
export const ACTIVE_ORDER_STATUSES = [
  'pending',
  'contacted',
  'in_progress',
  'shipped',
];

const verifiedUserSchema = new mongoose.Schema(
  {
    /** Public customer reference — mirrored on orders as customerUuid. */
    uuid: {
      type: String,
      unique: true,
      sparse: true,
      default: () => crypto.randomUUID().toLowerCase(),
    },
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
    role: {
      type: Number,
      enum: ROLE_IDS,
      default: ROLE_USER,
      required: true,
    },
    orders: {
      type: [String],
      default: [],
    },
    /** Bumped to revoke all outstanding JWTs (phone change, support action). */
    tokenVersion: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true },
);

verifiedUserSchema.index({ email: 1 }, { sparse: true });

export default mongoose.model('VerifiedUser', verifiedUserSchema, 'verified_users');