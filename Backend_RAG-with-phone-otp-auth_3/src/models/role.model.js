/**
 * Static role definitions — collection: roles
 * _id: 1 admin, 2 employee, 3 user (default for new registrations)
 */

import mongoose from 'mongoose';
import { ROLE_DEFINITIONS } from '../config/roles.js';

const roleSchema = new mongoose.Schema(
  {
    _id: {
      type: Number,
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
  },
  {
    versionKey: false,
    timestamps: false,
  },
);

export default mongoose.model('Role', roleSchema, 'roles');

export { ROLE_DEFINITIONS };
