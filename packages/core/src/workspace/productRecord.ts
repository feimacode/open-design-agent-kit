// One product across platforms (openspec improve-preview-navigation): the web
// and app flows of the same product share `metadata.product` on their
// manifests, so the preview can group them and switch between matching
// screens. Pure: no I/O.

export interface ProductRecord {
  id: string;
  name: string;
}

export type Platform = 'web' | 'app';

const PRODUCT_ID = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_PRODUCT_NAME = 120;

/** Validates the register tool's `product` input. */
export function validateProductInput(input: unknown): { ok: true; value: ProductRecord } | { ok: false; error: string } {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return { ok: false, error: 'product must be an object with id and name.' };
  const { id, name } = input as { id?: unknown; name?: unknown };
  if (typeof id !== 'string' || !PRODUCT_ID.test(id)) return { ok: false, error: 'product.id must be 1 to 64 characters of letters, digits, "-" and "_".' };
  const label = typeof name === 'string' && name.trim() ? name.trim().slice(0, MAX_PRODUCT_NAME) : id;
  return { ok: true, value: { id, name: label } };
}

/** The product recorded on a manifest's metadata, if any. */
export function productOf(metadata: unknown): ProductRecord | undefined {
  const raw = metadata && typeof metadata === 'object' ? (metadata as { product?: unknown }).product : undefined;
  const checked = raw === undefined ? undefined : validateProductInput(raw);
  return checked?.ok ? checked.value : undefined;
}

/** Metadata with the product set; a re-registration that passes none keeps the earlier one. */
export function withProductMetadata(metadata: Record<string, unknown> | undefined, product: ProductRecord | undefined, previousMetadata: unknown): Record<string, unknown> | undefined {
  const kept = product ?? productOf(previousMetadata);
  if (!kept) return metadata;
  return { ...(metadata ?? {}), product: kept };
}

/** App for phone and tablet screens, Web for everything else (a page with no device, or a desktop app window). */
export function platformForDevice(device: string | undefined): Platform {
  return device === 'iphone' || device === 'android' || device === 'tablet' ? 'app' : 'web';
}
