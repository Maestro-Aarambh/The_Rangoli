const UPLOAD = "/upload/";

const TRANSFORM_SEGMENT = /^[a-z0-9_:,-]+$/i;

export function isCloudinaryUrl(url) {
  return typeof url === "string" && /res\.cloudinary\.com/.test(url) && url.includes(UPLOAD);
}

function isGoogleImageUrl(url) {
  return typeof url === "string" && url.includes("googleusercontent.com");
}

function isUnsplashUrl(url) {
  return typeof url === "string" && url.includes("images.unsplash.com");
}

/** Strip existing Cloudinary transform segments, keep version + public id path. */
export function stripCloudinaryTransforms(url) {
  if (!isCloudinaryUrl(url)) return url;

  const [prefix, suffix] = url.split(UPLOAD);
  const segments = suffix.split("/");
  const kept = [];

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (/^v\d+$/.test(seg) || seg.includes(".")) {
      kept.push(...segments.slice(i));
      break;
    }
    if (TRANSFORM_SEGMENT.test(seg) && seg.includes("_")) continue;
    kept.push(...segments.slice(i));
    break;
  }

  return `${prefix}${UPLOAD}${(kept.length ? kept : segments).join("/")}`;
}

export function buildCloudinaryUrl(
  url,
  { width, quality = "auto:eco", format = "auto", crop = "limit" } = {}
) {
  const base = stripCloudinaryTransforms(url);
  const [prefix, suffix] = base.split(UPLOAD);
  const transforms = [`f_${format}`, `q_${quality}`];
  if (width) transforms.unshift(`w_${width}`, `c_${crop}`);
  return `${prefix}${UPLOAD}${transforms.join(",")}/${suffix}`;
}

function buildGoogleImageUrl(url, width) {
  const base = url.replace(/=w\d+(-.*)?$/, "").replace(/=s\d+(-.*)?$/, "");
  return `${base}=w${width}`;
}

function buildUnsplashUrl(url, width) {
  const base = url.split("?")[0];
  return `${base}?auto=format&fit=max&w=${width}&q=85`;
}

export const PRESET_CONFIG = {
  card: {
    widths: [180, 280, 400, 560],
    quality: "auto:eco",
    sizes: "(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 23vw",
  },
  search: {
    widths: [80, 120, 160, 200],
    quality: "auto:eco",
    sizes: "(max-width: 640px) 33vw, 180px",
  },
  detail: {
    widths: [400, 560, 720, 960],
    quality: "auto:good",
    sizes: "(max-width: 1024px) 90vw, 480px",
  },
  thumb: {
    widths: [48, 64, 96],
    quality: "auto:eco",
    sizes: "64px",
  },
  hero: {
    widths: [768, 1024, 1440, 1920],
    quality: "auto:good",
    sizes: "(max-width: 768px) 100vw, 33vw",
  },
  aisle: {
    widths: [640, 768, 1024, 1280],
    quality: "auto:good",
    sizes: "(max-width: 1024px) 100vw, 33vw",
  },
};

/** @deprecated use PRESET_CONFIG */
export const IMAGE_WIDTHS = Object.fromEntries(
  Object.entries(PRESET_CONFIG).map(([key, cfg]) => [key, cfg.widths])
);

/** @deprecated use PRESET_CONFIG */
export const IMAGE_SIZES = Object.fromEntries(
  Object.entries(PRESET_CONFIG).map(([key, cfg]) => [key, cfg.sizes])
);

function buildUrlForWidth(url, width, quality) {
  if (isCloudinaryUrl(url)) return buildCloudinaryUrl(url, { width, quality });
  if (isUnsplashUrl(url)) return buildUnsplashUrl(url, width);
  if (isGoogleImageUrl(url)) return buildGoogleImageUrl(url, width);
  return url;
}

/**
 * Build src + srcSet for Cloudinary, Unsplash, or Google image URLs.
 * Uses the smallest width as `src` so the first paint request stays light.
 */
export function buildImageSrcSet(url, widths = PRESET_CONFIG.card.widths, quality = "auto:eco") {
  const trimmed = typeof url === "string" ? url.trim() : url;
  if (!trimmed) return { src: "", srcSet: undefined };

  if (isCloudinaryUrl(trimmed) || isUnsplashUrl(trimmed) || isGoogleImageUrl(trimmed)) {
    const srcSet = widths
      .map((w) => `${buildUrlForWidth(trimmed, w, quality)} ${w}w`)
      .join(", ");
    const fallbackIndex = Math.min(1, widths.length - 1);
    const src = buildUrlForWidth(trimmed, widths[fallbackIndex], quality);
    return { src, srcSet };
  }

  return { src: trimmed, srcSet: undefined };
}

export function buildPresetImageSrcSet(url, preset = "card") {
  const cfg = PRESET_CONFIG[preset] ?? PRESET_CONFIG.card;
  return buildImageSrcSet(url, cfg.widths, cfg.quality);
}

/** Preload the first visible images for a grid (browser starts fetch before paint). */
export function preloadResponsiveImages(urls, preset = "card", limit = 8) {
  if (typeof document === "undefined") return;

  const cfg = PRESET_CONFIG[preset] ?? PRESET_CONFIG.card;

  urls.filter(Boolean).slice(0, limit).forEach((url) => {
    const { src, srcSet } = buildImageSrcSet(url, cfg.widths, cfg.quality);
    if (!src) return;

    const key = `${preset}:${src}`;
    if (document.querySelector(`link[data-preload="${key}"]`)) return;

    const link = document.createElement("link");
    link.rel = "preload";
    link.as = "image";
    link.href = src;
    link.dataset.preload = key;
    if (srcSet) {
      link.setAttribute("imagesrcset", srcSet);
      link.setAttribute("imagesizes", cfg.sizes);
    }
    document.head.appendChild(link);
  });
}
