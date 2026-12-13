import { getCatalog } from "@/lib/shopify";

export const runtime = "nodejs";

// Live prices, stock and variant ids for the configured sizes × shades × lengths.
export async function GET() {
  const catalog = await getCatalog();
  return Response.json(catalog, { headers: { "cache-control": "public, s-maxage=300, stale-while-revalidate=600" } });
}
