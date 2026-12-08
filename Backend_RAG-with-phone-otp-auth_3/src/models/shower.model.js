import mongoose from 'mongoose';

const attributeSchema = new mongoose.Schema(
  {
    k: { type: String, required: true, trim: true },
    v: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const showerSchema = new mongoose.Schema(
  {
    name:        { type: String, required: true, trim: true },
    sku:         { type: String, required: true, unique: true, uppercase: true, trim: true },
    altSkus:     { type: [String], default: [] },
    brand:       { type: String, trim: true },
    description: { type: String, trim: true },
    category:    { type: String, default: 'showers', trim: true, lowercase: true },
    collection:  { type: String, trim: true },
    finish:      { type: String, trim: true },
    price:       { type: Number, required: true, min: 0 },
    images:      { type: [String], default: [] },
    attributes:  { type: [attributeSchema], default: [] },
    tags:        { type: [String], default: [], index: true },
  },
  { timestamps: true }
);

showerSchema.index({ altSkus: 1 });
showerSchema.index({ category: 1, collection: 1 });
showerSchema.index({ finish: 1 });
showerSchema.index(
  { name: 'text', description: 'text', tags: 'text' },
  { name: 'shower_text_search' }
);

showerSchema.virtual('productType').get(function () {
  const attr = this.attributes.find((a) => a.k === 'type');
  return attr ? attr.v : null;
});

const Shower = mongoose.model('Shower', showerSchema);
export default Shower;