/**
 * Site-wide settings singleton.
 * Collection: RangoliRAG.site_settings
 */

import mongoose from 'mongoose';

const siteSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'storefront',
    },
    storefrontTheme: {
      type: String,
      trim: true,
      default: 'glass',
    },
  },
  { timestamps: true },
);

export default mongoose.model('SiteSettings', siteSettingsSchema, 'site_settings');
