import mongoose from 'mongoose';

const attributeSchema = new mongoose.Schema(
  { k: { type: String, required: true, trim: true }, v: { type: String, required: true, trim: true } },
  { _id: false }
);

const sanitarywaredSchema = new mongoose.Schema(
  {
    name:        { type: String, required: true, trim: true },
    sku:         { type: String, required: true, unique: true, uppercase: true, trim: true },
    brand:       { type: String, trim: true },
    description: { type: String, trim: true },
    category:    { type: String, default: 'sanitaryware', trim: true, lowercase: true },
    collection:  { type: String, trim: true },
    finish:      { type: String, trim: true },
    price:       { type: Number, required: true, min: 0 },
    images:      { type: [String], default: [] },
    attributes:  { type: [attributeSchema], default: [] },
    tags:        { type: [String], default: [], index: true },
  },
  { timestamps: true }
);

sanitarywaredSchema.index({ category: 1, collection: 1 });
sanitarywaredSchema.index({ finish: 1 });
sanitarywaredSchema.index({ name: 'text', description: 'text', tags: 'text' }, { name: 'sanitaryware_text_search' });

const Sanitaryware = mongoose.model('Sanitaryware', sanitarywaredSchema);
export default Sanitaryware;