/**
 * Renders an AI-generated bathroom preview returned by aqua-service.
 * Expects { mime_type, data_base64, caption?, name?, sku? }.
 */
export default function ChatGeneratedImage({ image }) {
  if (!image?.data_base64) return null;

  const mime = image.mime_type || "image/png";
  const src = `data:${mime};base64,${image.data_base64}`;
  const caption =
    image.caption ||
    (image.name ? `Bathroom preview · ${image.name}` : "Bathroom preview");

  return (
    <div className="flex justify-start w-full">
      <figure className="max-w-[min(100%,22rem)] sm:max-w-[min(100%,28rem)] overflow-hidden border border-line bg-surface theme-panel">
        <img
          src={src}
          alt={caption}
          className="block w-full h-auto object-cover"
          loading="lazy"
        />
        <figcaption className="px-3 py-2 text-[11px] leading-snug text-muted border-t border-line/60">
          {caption}
          <span className="block mt-0.5 text-muted-light">
            AI-generated illustration — not an exact install photo
          </span>
        </figcaption>
      </figure>
    </div>
  );
}
