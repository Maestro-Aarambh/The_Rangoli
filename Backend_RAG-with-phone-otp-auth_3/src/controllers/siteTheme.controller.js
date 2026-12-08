import SiteSettings from '../models/siteSettings.model.js';
import {
  DEFAULT_STOREFRONT_THEME,
  isValidStorefrontTheme,
} from '../util/storefrontTheme.util.js';

const SETTINGS_KEY = 'storefront';

async function readStorefrontTheme() {
  const doc = await SiteSettings.findOne({ key: SETTINGS_KEY }).lean();
  const theme = doc?.storefrontTheme;
  return isValidStorefrontTheme(theme) ? theme : DEFAULT_STOREFRONT_THEME;
}

export async function getPublicSiteTheme(req, res, next) {
  try {
    const theme = await readStorefrontTheme();
    return res.json({ theme });
  } catch (err) {
    next(err);
  }
}

export async function getAdminSiteTheme(req, res, next) {
  try {
    const theme = await readStorefrontTheme();
    return res.json({ theme });
  } catch (err) {
    next(err);
  }
}

export async function updateSiteTheme(req, res, next) {
  try {
    const { theme } = req.body ?? {};
    if (!isValidStorefrontTheme(theme)) {
      return res.status(400).json({ message: 'Invalid storefront theme.' });
    }

    const doc = await SiteSettings.findOneAndUpdate(
      { key: SETTINGS_KEY },
      { storefrontTheme: theme },
      { upsert: true, returnDocument: 'after', lean: true },
    );

    return res.json({
      message: 'Storefront theme updated.',
      theme: doc.storefrontTheme,
    });
  } catch (err) {
    next(err);
  }
}
