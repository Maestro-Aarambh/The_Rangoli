import mongoose from 'mongoose';

const filterFieldSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true },
    label: { type: String, required: true, trim: true },
    type: { type: String, enum: ['checkbox', 'pill', 'range'], required: true },
    field: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const catalogCategorySchema = new mongoose.Schema(
  {
    apiSlug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    sourceCollection: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    label: { type: String, required: true, trim: true },
    outcome: { type: String, default: '', trim: true },
    heroDescription: { type: String, default: '', trim: true },
    navOrder: { type: Number, default: 0 },
    navVisible: { type: Boolean, default: true },
    active: { type: Boolean, default: true },
    filterConfig: { type: [filterFieldSchema], default: [] },
    filterFieldKeys: { type: [String], default: [] },
    filterAttrKeys: { type: [String], default: [] },
    specFields: { type: [String], default: [] },
    productTypes: { type: [String], default: [] },
    behaviors: {
      hideFinish: { type: Boolean, default: false },
      hideCollection: { type: Boolean, default: false },
      cardSubtitleField: { type: String, default: 'collection' },
    },
  },
  { timestamps: true },
);

catalogCategorySchema.index({ active: 1, navOrder: 1 });

export default mongoose.model('CatalogCategory', catalogCategorySchema, 'catalog_categories');
