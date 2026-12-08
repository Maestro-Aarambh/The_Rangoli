export function buildAdminProductForm(product, specFieldKeys = []) {
  const form = {
    sku: product?.sku || "",
    name: product?.name || "",
    brand: product?.brand || "",
    collection: product?.collection || "",
    source_collection: product?.source_collection || "faucets",
    type: product?.type || "",
    finish: product?.finish || product?.finish_display || "Chrome",
    price: product?.price ?? "",
    description: product?.description || "",
    images: (product?.images || []).join("\n"),
    note: "",
  };

  for (const key of specFieldKeys) {
    form[key] = product?.[key] || "";
  }

  return form;
}

export function buildAdminProductPatch(form, specFieldKeys = []) {
  const body = {
    name: form.name,
    brand: form.brand,
    collection: form.collection,
    source_collection: form.source_collection,
    type: form.type,
    finish: form.finish,
    price: Number(form.price),
    description: form.description,
    images: form.images,
    note: form.note,
  };

  for (const key of specFieldKeys) {
    if (form[key]) body[key] = form[key];
  }

  return body;
}
