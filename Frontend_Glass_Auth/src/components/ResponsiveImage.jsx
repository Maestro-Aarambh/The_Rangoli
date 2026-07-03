import { useState } from "react";
import { buildImageSrcSet, buildPresetImageSrcSet, PRESET_CONFIG } from "@/lib/imageSrcset";

export default function ResponsiveImage({
  src,
  alt = "",
  preset = "card",
  widths,
  sizes,
  className = "",
  loading = "lazy",
  decoding = "async",
  priority = false,
  onError,
  ...props
}) {
  const [loaded, setLoaded] = useState(false);
  const normalizedSrc = typeof src === "string" ? src.trim() : src;
  const cfg = PRESET_CONFIG[preset] ?? PRESET_CONFIG.card;
  const resolvedWidths = widths ?? cfg.widths;
  const resolvedSizes = sizes ?? cfg.sizes;
  const { src: resolvedSrc, srcSet } = widths
    ? buildImageSrcSet(normalizedSrc, resolvedWidths, cfg.quality)
    : buildPresetImageSrcSet(normalizedSrc, preset);

  if (!resolvedSrc) return null;

  const resolvedLoading = priority ? "eager" : loading;

  return (
    <img
      src={resolvedSrc}
      srcSet={srcSet}
      sizes={srcSet ? resolvedSizes : undefined}
      alt={alt}
      className={[
        className,
        "transition-opacity duration-300",
        loaded ? "opacity-100" : "opacity-0",
      ].join(" ")}
      loading={resolvedLoading}
      decoding={decoding}
      fetchPriority={priority ? "high" : undefined}
      onLoad={() => setLoaded(true)}
      onError={onError}
      {...props}
    />
  );
}
