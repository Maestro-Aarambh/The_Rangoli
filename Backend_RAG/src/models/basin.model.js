import mongoose from 'mongoose';

const attributeSchema = new mongoose.Schema(
  { k: { type: String, required: true, trim: true }, v: { type: String, required: true, trim: true } },
  { _id: false }
);

const basinSchema = new mongoose.Schema(
  {
    name:        { type: String, required: true, trim: true },
    sku:         { type: String, required: true, unique: true, uppercase: true, trim: true },
    brand:       { type: String, trim: true },
    description: { type: String, trim: true },
    category:    { type: String, default: 'basins', trim: true, lowercase: true },
    collection:  { type: String, trim: true },
    finish:      { type: String, trim: true },
    price:       { type: Number, required: true, min: 0 },
    images:      { type: [String], default: [] },
    attributes:  { type: [attributeSchema], default: [] },
    tags:        { type: [String], default: [], index: true },
  },
  { timestamps: true }
);

basinSchema.index({ category: 1, collection: 1 });
basinSchema.index({ finish: 1 });
basinSchema.index({ name: 'text', description: 'text', tags: 'text' }, { name: 'basin_text_search' });

const Basin = mongoose.model('Basin', basinSchema);
export default Basin;