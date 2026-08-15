import mongoose from 'mongoose';

/**
 * Audit log for admin catalog changes — enables DB revert of create/update/delete.
 */
const productChangeLogSchema = new mongoose.Schema(
  {
    action: {
      type: String,
      enum: ['create', 'update', 'delete'],
      required: true,
    },
    sku: { type: String, required: true, index: true },
    source_collection: { type: String },
    snapshotBefore: { type: mongoose.Schema.Types.Mixed, default: null },
    snapshotAfter: { type: mongoose.Schema.Types.Mixed, default: null },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'VerifiedUser', default: null },
    note: { type: String, default: '' },
    reverted: { type: Boolean, default: false, index: true },
    revertedAt: { type: Date, default: null },
    ragStatus: {
      type: String,
      enum: ['pending', 'ready', 'failed', 'skipped'],
      default: 'pending',
    },
    ragError: { type: String, default: null },
  },
  { timestamps: true, collection: 'product_change_logs' }
);

productChangeLogSchema.index({ createdAt: -1 });

const ProductChangeLog = mongoose.model('ProductChangeLog', productChangeLogSchema);
export default ProductChangeLog;
