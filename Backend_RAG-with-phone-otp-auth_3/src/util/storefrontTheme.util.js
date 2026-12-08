/** Storefront theme ids — must match Frontend_Glass_Auth/src/theme/constants.js */
export const VALID_STOREFRONT_THEMES = [
  'original',
  'glass',
  'liquid-glass',
  'clay',
  'skeuomorphism',
  'neo-brutalism',
  'neomorphism',
  'maximalism',
  'bento-grid',
  'spatial-ui',
];

export const DEFAULT_STOREFRONT_THEME = 'glass';

export function isValidStorefrontTheme(id) {
  return typeof id === 'string' && VALID_STOREFRONT_THEMES.includes(id);
}
