import type { NextConfig } from "next";

// Who may frame the try-on: the store's own domain, *.myshopify.com (theme previews) and the
// Shopify admin theme editor, plus any extra origins in EMBED_ALLOWED_ORIGINS.
const domain = (process.env.SHOPIFY_STORE_DOMAIN || "").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
const ancestors = [
  "'self'",
  "https://*.myshopify.com",
  "https://admin.shopify.com",
  ...(domain ? [`https://${domain}`, `https://www.${domain.replace(/^www\./, "")}`] : []),
  ...(process.env.EMBED_ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean),
].join(" ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      {
        source: "/embed",
        headers: [
          { key: "Content-Security-Policy", value: `frame-ancestors ${ancestors}` },
          { key: "Permissions-Policy", value: "camera=(self)" },
        ],
      },
      {
        source: "/embed.js",
        headers: [
          { key: "Cache-Control", value: "public, max-age=300, s-maxage=3600" },
          { key: "Access-Control-Allow-Origin", value: "*" },
        ],
      },
    ];
  },
};

export default nextConfig;
