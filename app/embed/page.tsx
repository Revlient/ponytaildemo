import { BRAND } from "@/config/settings";
import TryOn from "@/components/TryOn";
import { productFromHandle } from "@/lib/catalog";
import { allowedParent, leadCaptureOn, whatsappNumber } from "@/lib/site";

export const dynamic = "force-dynamic";

// Opened by public/embed.js in a full-screen iframe on the Shopify product page:
//   /embed?product=<product handle>&origin=<store origin>
export default async function Embed({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  return (
    <main className="embed">
      <TryOn
        embedded
        parentOrigin={allowedParent(one(sp.origin))}
        preselect={productFromHandle(one(sp.product))}
        whatsapp={whatsappNumber()}
        leadCapture={leadCaptureOn()}
      />
      <p className="embed-foot small muted">Try-on by {BRAND.provider.name} · photos are never stored</p>
    </main>
  );
}
