import "server-only";
import { SHADES, SHOPIFY_OPTIONS, SIZES } from "@/config/settings";
import { variantKey, type Catalog, type VariantInfo } from "./catalog";

// Products, variants, prices and stock come from Shopify. Shades and rules stay in settings.
//  - With SHOPIFY_STOREFRONT_TOKEN: Storefront API (prices in the store's AU context).
//  - Without it: the store's public /products.json for variant ids and stock (no prices, see below).

const DOMAIN = (process.env.SHOPIFY_STORE_DOMAIN || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
const TOKEN = process.env.SHOPIFY_STOREFRONT_TOKEN || "";
const VERSION = process.env.SHOPIFY_API_VERSION || "2026-10";
const COUNTRY = process.env.SHOPIFY_COUNTRY || "AU";
const REVALIDATE = 300;

export const storeUrl = () => (DOMAIN ? `https://${DOMAIN}` : null);

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
const shadeByOption = new Map(SHADES.map((s) => [norm(s.name), s.code as string]));
const inchesByOption = (v: string) => {
  const n = Number(/(\d+)/.exec(v)?.[1]);
  return Number.isFinite(n) && norm(v) === norm(SHOPIFY_OPTIONS.lengthValue(n)) ? n : null;
};
const numericId = (gid: string) => gid.split("/").pop() ?? gid;

async function storefront<T>(query: string, variables: Record<string, unknown>, revalidate: number | false = REVALIDATE): Promise<T> {
  const res = await fetch(`https://${DOMAIN}/api/${VERSION}/graphql.json`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-shopify-storefront-access-token": TOKEN },
    body: JSON.stringify({ query, variables }),
    ...(revalidate === false ? { cache: "no-store" as const } : { next: { revalidate } }),
  });
  const json = (await res.json().catch(() => ({}))) as { data?: T; errors?: { message: string }[] };
  if (!res.ok || json.errors?.length || !json.data) {
    throw new Error(`Storefront ${res.status}: ${json.errors?.map((e) => e.message).join("; ") || "no data"}`);
  }
  return json.data;
}

type SfVariant = { id: string; availableForSale: boolean; price: { amount: string; currencyCode: string }; selectedOptions: { name: string; value: string }[] };

async function fromStorefront(): Promise<Catalog["variants"]> {
  const vars: Record<string, string> = { country: COUNTRY };
  const fields = SIZES.map((s, i) => {
    vars[`h${i}`] = s.handle;
    return `p${i}: product(handle: $h${i}) { variants(first: 250) { nodes { id availableForSale price { amount currencyCode } selectedOptions { name value } } } }`;
  }).join("\n");
  const decl = SIZES.map((_, i) => `$h${i}: String!`).join(", ");
  const data = await storefront<Record<string, { variants: { nodes: SfVariant[] } } | null>>(
    `query Sizes(${decl}, $country: CountryCode) @inContext(country: $country) {\n${fields}\n}`,
    vars,
  );
  const out: Catalog["variants"] = {};
  SIZES.forEach((size, i) => {
    for (const v of data[`p${i}`]?.variants.nodes ?? []) {
      const opt = (name: string) => v.selectedOptions.find((o) => norm(o.name) === norm(name))?.value ?? "";
      const shade = shadeByOption.get(norm(opt(SHOPIFY_OPTIONS.shade)));
      const lengthOpt = opt(SHOPIFY_OPTIONS.length);
      const inches = lengthOpt ? inchesByOption(lengthOpt) : size.lengths.length === 1 ? size.lengths[0] : null;
      if (!shade || !inches) continue;
      out[variantKey(size.id, shade, inches)] = {
        id: v.id,
        numericId: numericId(v.id),
        price: Number(v.price.amount),
        currency: v.price.currencyCode,
        available: v.availableForSale,
      };
    }
  });
  return out;
}

type PublicProduct = {
  handle: string;
  options: { name: string; position: number }[];
  variants: { id: number; price: string; available: boolean; option1: string | null; option2: string | null; option3: string | null }[];
};

// One request to the store's public catalogue. Used for variant ids and stock only: Shopify Markets
// localises its prices to the visitor's country, so the UI never shows prices from this source.
async function fromPublicJson(): Promise<Catalog["variants"]> {
  const res = await fetch(`https://${DOMAIN}/products.json?limit=250`, { next: { revalidate: REVALIDATE } });
  if (!res.ok) throw new Error(`products.json ${res.status}`);
  const { products } = (await res.json()) as { products: PublicProduct[] };
  const out: Catalog["variants"] = {};
  for (const size of SIZES) {
    const p = products.find((x) => x.handle === size.handle);
    if (!p) continue;
    const pos = (name: string) => p.options.find((o) => norm(o.name) === norm(name))?.position;
    const si = pos(SHOPIFY_OPTIONS.shade);
    const li = pos(SHOPIFY_OPTIONS.length);
    for (const v of p.variants) {
      const val = (n?: number) => (n ? (v[`option${n}` as "option1"] ?? "") : "");
      const shade = shadeByOption.get(norm(val(si)));
      const inches = li ? inchesByOption(val(li)) : size.lengths.length === 1 ? size.lengths[0] : null;
      if (!shade || !inches) continue;
      const info: VariantInfo = {
        id: `gid://shopify/ProductVariant/${v.id}`,
        numericId: String(v.id),
        price: Number(v.price),
        currency: "", // unknown: localised to the server's location
        available: v.available,
      };
      out[variantKey(size.id, shade, inches)] = info;
    }
  }
  return out;
}

let memo: { at: number; catalog: Catalog } | null = null;

export async function getCatalog(): Promise<Catalog> {
  if (!DOMAIN) return { source: "none", storeUrl: null, variants: {} };
  if (memo && Date.now() - memo.at < REVALIDATE * 1000) return memo.catalog;
  let catalog: Catalog;
  try {
    catalog = TOKEN
      ? { source: "storefront", storeUrl: storeUrl(), variants: await fromStorefront() }
      : { source: "public", storeUrl: storeUrl(), variants: await fromPublicJson() };
  } catch (e) {
    console.error("Shopify catalogue failed", e);
    catalog = { source: "none", storeUrl: storeUrl(), variants: {} };
  }
  if (catalog.source !== "none" && !Object.keys(catalog.variants).length) {
    console.warn(JSON.stringify({ evt: "shopify_no_variants", hint: "Check size handles, SHOPIFY_OPTIONS names and shade names in config/settings.ts" }));
  }
  memo = { at: Date.now(), catalog };
  return catalog;
}

// Storefront cart → checkout URL. Returns null without a token (caller uses a cart permalink).
export async function createCheckout(lines: { variantId: string; quantity: number }[]) {
  if (!DOMAIN || !TOKEN) return null;
  const data = await storefront<{ cartCreate: { cart: { checkoutUrl: string } | null; userErrors: { message: string }[] } }>(
    `mutation Cart($lines: [CartLineInput!]!, $country: CountryCode) {
      cartCreate(input: { lines: $lines, buyerIdentity: { countryCode: $country }, attributes: [{ key: "source", value: "ai-try-on" }] }) {
        cart { checkoutUrl }
        userErrors { message }
      }
    }`,
    { lines: lines.map((l) => ({ merchandiseId: l.variantId, quantity: l.quantity })), country: COUNTRY },
    false,
  );
  if (data.cartCreate.userErrors.length || !data.cartCreate.cart) {
    throw new Error(data.cartCreate.userErrors.map((e) => e.message).join("; ") || "cartCreate failed");
  }
  return data.cartCreate.cart.checkoutUrl;
}

export const cartPermalink = (numericVariantId: string, qty = 1) =>
  DOMAIN ? `https://${DOMAIN}/cart/${numericVariantId}:${qty}` : null;
