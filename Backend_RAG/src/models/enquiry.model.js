/**
 * src/models/enquiry.model.js
 *
 * Stores customer quote requests — cart items + contact details.
 * Collection: RangoliRAG.orders
 */

import mongoose from 'mongoose';

const cartItemSchema = new mongoose.Schema({
  sku:      { type: String, required: true },
  name:     { type: String, default: '' },
  price:    { type: Number, default: 0 },
  qty:      { type: Number, default: 1 },
  category: { type: String, default: '' },
  image:    { type: String, default: '' },
}, { _id: false });

const enquirySchema = new mongoose.Schema({
  customer: {
    name:    { type: String, required: true, trim: true },
    phone:   { type: String, required: true, trim: true },
    email:   { type: String, trim: true, lowercase: true, default: '' },
    address: { type: String, trim: true, default: '' },
    notes:   { type: String, trim: true, default: '' },
  },
  items:  { type: [cartItemSchema], required: true },
  total:  { type: Number, default: 0 },
  status: {
    type: String,
    enum: ['pending', 'contacted', 'closed'],
    default: 'pending',
  },
}, { timestamps: true });

export default mongoose.model('Enquiry', enquirySchema, 'orders');