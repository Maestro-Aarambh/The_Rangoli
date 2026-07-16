"""
Bathroom visualization — generate a scene image for a selected catalogue product
via Google AI Studio / Gemini image models (google-genai SDK).
"""

from __future__ import annotations

import base64
import os
import re
from typing import Any
from urllib.request import Request, urlopen

_VISUALIZE_RE = re.compile(
    r"\b("
    r"(?:what|how)\s+(?:will|would|does)\s+(?:this|it|that)\s+look\b|"
    r"look\s+like\s+in\s+(?:a\s+|my\s+)?bathroom|"
    r"look\s+in\s+(?:a\s+|my\s+)?bathroom|"
    r"show\s+(?:me\s+)?(?:how\s+)?(?:it|this|that)\s+(?:would\s+|will\s+)?look|"
    r"visualize|visuali[sz]e|"
    r"bathroom\s+(?:preview|render|scene|mock(?:[\s-]?up)?|visual)|"
    r"generate\s+(?:an?\s+)?(?:image|picture|photo|render)|"
    r"put\s+(?:it|this|that)\s+in\s+(?:a\s+)?bathroom"
    r")\b",
    re.I,
)

_SKU_PREFIX_RE = re.compile(
    r"About\s+SKU\s+([A-Za-z0-9][A-Za-z0-9._-]{2,})\b",
    re.I,
)

_DEFAULT_MODEL = "gemini-2.5-flash-image"


def is_bathroom_visualize_query(query: str) -> bool:
    q = (query or "").strip()
    if not q:
        return False
    return bool(_VISUALIZE_RE.search(q))


def _gemini_api_key() -> str | None:
    return (
        os.environ.get("GEMINI_API_KEY")
        or os.environ.get("GOOGLE_API_KEY")
        or os.environ.get("GOOGLE_AI_API_KEY")
        or None
    )


def _image_model() -> str:
    return (os.environ.get("GEMINI_IMAGE_MODEL") or _DEFAULT_MODEL).strip()


def resolve_visualize_product(query: str, history: list[dict] | None) -> dict | None:
    """Resolve the product to visualize from SKU prefix, ordinal, or last shown."""
    from rag.retriever import fetch_product_by_sku
    from rag.ordinal import (
        resolve_ordinal_products,
        resolve_referenced_product,
        resolve_shown_products,
    )
    from products import _enrich_from_db

    m = _SKU_PREFIX_RE.search(query or "")
    if m:
        doc = fetch_product_by_sku(m.group(1).upper())
        if doc:
            return _enrich_from_db(doc)

    # Strip "About SKU …:" before ordinal / reference checks
    bare = re.sub(r"^About\s+SKU\s+[A-Za-z0-9._-]+(?:\s*\([^)]*\))?\s*:\s*", "", query or "", flags=re.I)

    ordinal = resolve_ordinal_products(bare, history)
    if ordinal:
        return _enrich_from_db(ordinal[0])

    referenced = resolve_referenced_product(history)
    if referenced:
        return _enrich_from_db(referenced)

    shown = resolve_shown_products(history) or []
    if len(shown) == 1:
        return _enrich_from_db(shown[0])

    return None


def _product_image_url(product: dict) -> str | None:
    images = product.get("images") or []
    for img in images:
        if isinstance(img, str) and img.strip().startswith(("http://", "https://")):
            return img.strip()
    image = product.get("image")
    if isinstance(image, str) and image.strip().startswith(("http://", "https://")):
        return image.strip()
    return None


def _download_image_bytes(url: str, timeout: float = 12.0) -> tuple[bytes, str] | None:
    try:
        req = Request(url, headers={"User-Agent": "RangoliAqua/1.0"})
        with urlopen(req, timeout=timeout) as resp:
            data = resp.read()
            ctype = (resp.headers.get("Content-Type") or "image/jpeg").split(";")[0].strip()
            if not ctype.startswith("image/"):
                ctype = "image/jpeg"
            if not data:
                return None
            return data, ctype
    except Exception as exc:
        print(f"[visualize] product image download failed: {exc}", flush=True)
        return None


def _build_prompt(product: dict) -> str:
    name = (product.get("name") or "bathroom fixture").strip()
    brand = (product.get("brand") or "").strip()
    finish = (product.get("finish_display") or product.get("finish") or "").strip()
    collection = (product.get("source_collection") or product.get("category") or "").strip()
    sku = (product.get("sku") or "").strip()

    parts = [name]
    if brand:
        parts.append(f"by {brand}")
    if finish:
        parts.append(f"in {finish} finish")
    if collection:
        parts.append(f"({collection})")
    if sku:
        parts.append(f"SKU {sku}")

    subject = " ".join(parts)
    return (
        f"Photorealistic interior photograph of a modern Indian residential bathroom. "
        f"Feature this exact catalogue product installed in the scene: {subject}. "
        f"Keep the product's shape, colour, and finish faithful to the reference photo if provided. "
        f"Clean contemporary bathroom with soft natural light, tasteful tiles, no people, "
        f"no text overlays, no watermarks, no logos other than what is on the product itself. "
        f"Wide-angle lifestyle shot, high detail, realistic materials."
    )


def _extract_inline_image(response: Any) -> tuple[bytes, str] | None:
    parts = getattr(response, "parts", None) or []
    for part in parts:
        inline = getattr(part, "inline_data", None)
        if inline is None:
            continue
        data = getattr(inline, "data", None)
        mime = getattr(inline, "mime_type", None) or "image/png"
        if not data:
            continue
        if isinstance(data, str):
            try:
                raw = base64.b64decode(data)
            except Exception:
                continue
        else:
            raw = bytes(data)
        if raw:
            return raw, mime

    # Fallback: some SDK versions expose generated_images on imagen calls
    generated = getattr(response, "generated_images", None) or []
    for item in generated:
        image = getattr(item, "image", None)
        if image is None:
            continue
        raw = getattr(image, "image_bytes", None)
        mime = getattr(image, "mime_type", None) or "image/png"
        if raw:
            return bytes(raw), mime
    return None


def generate_bathroom_image(product: dict) -> dict[str, Any]:
    """
    Call Gemini image generation. Returns:
      { ok, mime_type, data_base64, prompt, model, error? }
    """
    key = _gemini_api_key()
    if not key:
        return {
            "ok": False,
            "error": "missing_api_key",
            "message": (
                "Bathroom preview needs a Google AI Studio key. "
                "Set GEMINI_API_KEY in aqua-service/.env (or showroom-scripts/.env), "
                "then restart Aqua."
            ),
        }

    prompt = _build_prompt(product)
    model = _image_model()

    try:
        from google import genai
        from google.genai import types
    except ImportError:
        return {
            "ok": False,
            "error": "missing_sdk",
            "message": (
                "Install the Google Gen AI SDK: pip install google-genai "
                "then restart Aqua."
            ),
        }

    try:
        client = genai.Client(api_key=key)
        contents: list[Any] = [prompt]

        image_url = _product_image_url(product)
        if image_url:
            downloaded = _download_image_bytes(image_url)
            if downloaded:
                img_bytes, img_mime = downloaded
                contents = [
                    types.Part.from_bytes(data=img_bytes, mime_type=img_mime),
                    prompt,
                ]

        response = client.models.generate_content(
            model=model,
            contents=contents,
            config=types.GenerateContentConfig(
                response_modalities=["TEXT", "IMAGE"],
            ),
        )
        extracted = _extract_inline_image(response)
        if not extracted:
            return {
                "ok": False,
                "error": "no_image",
                "message": (
                    "The image model did not return a picture. "
                    "Try again in a moment, or check GEMINI_IMAGE_MODEL."
                ),
                "model": model,
                "prompt": prompt,
            }

        raw, mime = extracted
        return {
            "ok": True,
            "mime_type": mime,
            "data_base64": base64.b64encode(raw).decode("ascii"),
            "model": model,
            "prompt": prompt,
            "product_sku": product.get("sku") or "",
            "product_name": product.get("name") or "",
        }
    except Exception as exc:
        print(f"[visualize] generation failed: {exc}", flush=True)
        return {
            "ok": False,
            "error": "generation_failed",
            "message": (
                "Could not generate a bathroom preview right now. "
                "Please try again shortly."
            ),
            "detail": str(exc)[:240],
            "model": model,
        }


def handle_visualize_turn(
    user_input: str,
    history: list[dict],
    session_profile: dict,
) -> dict[str, Any]:
    """Full turn handler for bathroom visualization requests."""
    product = resolve_visualize_product(user_input, history)
    if not product:
        reply = (
            "Select a product card first (or tell me which SKU), then ask "
            "“what will this look like in a bathroom?” and I’ll generate a preview."
        )
        history.append({"role": "user", "content": user_input})
        history.append({"role": "assistant", "content": reply})
        return {
            "reply": reply,
            "history": history,
            "products": [],
            "action": None,
            "session_profile": session_profile,
            "generated_image": None,
            "meta": {
                "engine": "langchain",
                "visualize": True,
                "visualize_error": "no_product",
            },
        }

    from products import products_for_ui

    ui_products = products_for_ui([product], reply="")
    result = generate_bathroom_image(product)

    if not result.get("ok"):
        reply = result.get("message") or "Could not generate a bathroom preview."
        history.append({"role": "user", "content": user_input})
        history.append({"role": "assistant", "content": reply})
        return {
            "reply": reply,
            "history": history,
            "products": ui_products,
            "action": None,
            "session_profile": session_profile,
            "generated_image": None,
            "meta": {
                "engine": "langchain",
                "visualize": True,
                "visualize_error": result.get("error") or "failed",
                "visualize_model": result.get("model"),
            },
        }

    name = product.get("name") or product.get("sku") or "this product"
    reply = (
        f"Here’s an illustrative preview of how **{name}** could look in a bathroom. "
        f"This is AI-generated for inspiration — finishes and install details may differ. "
        f"Visit The Rangoli showroom to see the real piece."
    )
    history.append({"role": "user", "content": user_input})
    history.append({"role": "assistant", "content": reply})

    generated_image = {
        "mime_type": result["mime_type"],
        "data_base64": result["data_base64"],
        "sku": result.get("product_sku") or "",
        "name": result.get("product_name") or "",
        "caption": f"Bathroom preview · {name}",
    }
    return {
        "reply": reply,
        "history": history,
        "products": ui_products,
        "action": None,
        "session_profile": session_profile,
        "generated_image": generated_image,
        "meta": {
            "engine": "langchain",
            "visualize": True,
            "visualize_model": result.get("model"),
            "product_sku": generated_image["sku"],
        },
    }
