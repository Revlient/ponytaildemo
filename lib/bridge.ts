// Messages between the try-on (inside the iframe) and public/embed.js on the Shopify page.
// Only ever posts to the one parent origin the server allow-listed for this page.

let parentOrigin: string | null = null;

export function setParentOrigin(origin: string | null) {
  parentOrigin = origin;
}

export const embedded = () => typeof window !== "undefined" && window.parent !== window && !!parentOrigin;

export function postToParent(msg: Record<string, unknown>) {
  if (!embedded() || !parentOrigin) return false;
  window.parent.postMessage({ source: "og-tryon", ...msg }, parentOrigin);
  return true;
}

// Ask the store page to add a variant to its own cart; resolves true once it confirms.
export function addToStoreCart(variantId: string, quantity = 1, timeoutMs = 6000): Promise<boolean> {
  if (!embedded()) return Promise.resolve(false);
  const id = Math.random().toString(36).slice(2);
  return new Promise((resolve) => {
    const done = (ok: boolean) => {
      window.removeEventListener("message", onMsg);
      clearTimeout(timer);
      resolve(ok);
    };
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== parentOrigin || e.data?.source !== "og-tryon-host" || e.data?.id !== id) return;
      done(e.data.type === "added");
    };
    const timer = setTimeout(() => done(false), timeoutMs);
    window.addEventListener("message", onMsg);
    postToParent({ type: "add", id, variantId, quantity });
  });
}
