import { sampleById } from "@/lib/samples";

export const runtime = "nodejs";

// Serves the demo sample photos from Unsplash through our own origin, so the browser can
// read the pixels for cropping. Only ids listed in lib/samples.ts are allowed.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const sample = sampleById(url.searchParams.get("id") ?? "");
  if (!sample) return new Response("Not found", { status: 404 });
  const w = Math.min(1400, Math.max(120, Number(url.searchParams.get("w")) || 1280));

  const upstream = await fetch(`https://images.unsplash.com/${sample.photo}?w=${w}&q=85&fm=jpg`);
  if (!upstream.ok) return new Response("Sample unavailable", { status: 502 });

  return new Response(await upstream.arrayBuffer(), {
    headers: {
      "content-type": "image/jpeg",
      "cache-control": "public, max-age=86400, s-maxage=604800",
    },
  });
}
