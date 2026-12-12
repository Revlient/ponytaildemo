// Helpers over config/settings.ts, shared by server and browser.
import {
  BRAND, LENGTHS, SHADES, SIZES, STYLES,
  type ShadeCode, type ShadeDef, type SizeDef, type SizeId, type StyleId,
} from "@/config/settings";

export { BRAND, SHADES, SIZES, STYLES, LENGTHS };
export type { ShadeCode, ShadeDef, SizeDef, SizeId, StyleId };

export const shadeByCode = (code: unknown): ShadeDef | undefined =>
  SHADES.find((s) => s.code === code);
export const sizeById = (id: unknown): SizeDef | undefined => SIZES.find((s) => s.id === id);
export const styleById = (id: unknown) => STYLES.find((s) => s.id === id);
export const isShadeCode = (c: unknown): c is ShadeCode => !!shadeByCode(c);
export const isSizeId = (c: unknown): c is SizeId => !!sizeById(c);
export const isStyleId = (c: unknown): c is StyleId => !!styleById(c);

// Which configured size or shade a Shopify product handle refers to (for the product-page embed).
export function productFromHandle(handle: unknown): { size?: SizeId; shade?: ShadeCode } {
  if (typeof handle !== "string") return {};
  const size = SIZES.find((s) => s.handle === handle);
  if (size) return { size: size.id };
  const shade = SHADES.find((s) => "shadeProductHandle" in s && s.shadeProductHandle === handle);
  if (shade) return { shade: shade.code };
  return {};
}

export const shadeLabel = (s: ShadeDef) => `${s.code} ${s.name}`;

export function shadeGradient(s: ShadeDef, angle = 180) {
  return `linear-gradient(${angle}deg, ${s.swatch[0]} 0%, ${s.swatch[1]} 48%, ${s.swatch[2]} 100%)`;
}

export function formatPrice(amount: number, currency: string = BRAND.currency) {
  try {
    return new Intl.NumberFormat(BRAND.locale, { style: "currency", currency, maximumFractionDigits: amount % 1 ? 2 : 0 }).format(amount);
  } catch {
    return `$${amount.toFixed(2)}`;
  }
}

// ── Live catalogue from Shopify, as sent to the browser ──
export type VariantInfo = {
  id: string; // Storefront GID, gid://shopify/ProductVariant/123
  numericId: string;
  price: number;
  currency: string;
  available: boolean;
};

export type Catalog = {
  source: "storefront" | "public" | "none";
  storeUrl: string | null;
  // key: variantKey(size, shade, inches)
  variants: Record<string, VariantInfo>;
};

export const variantKey = (size: string, shade: string, inches: number) => `${size}|${shade}|${inches}`;

export function variantFor(catalog: Catalog | null, size: string, shade: string, inches: number) {
  return catalog?.variants[variantKey(size, shade, inches)];
}

// Lengths a size can actually be bought in for a shade (falls back to config when Shopify is unknown).
export function lengthsFor(catalog: Catalog | null, size: SizeDef, shade?: string) {
  if (!catalog || catalog.source === "none" || !shade) return [...size.lengths];
  // Size missing from Shopify entirely (e.g. wrong handle): don't hide it, fall back to settings.
  if (!Object.keys(catalog.variants).some((k) => k.startsWith(`${size.id}|`))) return [...size.lengths];
  return size.lengths.filter((l) => catalog.variants[variantKey(size.id, shade, l)]?.available === true);
}

// Only Storefront API prices are trusted (fetched in the AU market). Otherwise null: "price in bag".
export function priceFor(catalog: Catalog | null, size: SizeDef, shade: string, inches: number) {
  if (catalog?.source !== "storefront") return null;
  const v = variantFor(catalog, size.id, shade, inches);
  return v ? { amount: v.price, currency: v.currency } : null;
}

export const LENGTH_FALL = LENGTHS;
