import type { Metadata, Viewport } from "next";
import { BRAND } from "@/config/settings";
import "./globals.css";

export const metadata: Metadata = {
  title: `${BRAND.name} · AI ponytail try-on`,
  description: "Take two photos and see clip-in ponytails matched to your shade, styled on your own hair.",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: BRAND.colors.light.bg },
    { media: "(prefers-color-scheme: dark)", color: BRAND.colors.dark.bg },
  ],
};

// Brand colours from config/settings.ts become CSS variables.
const vars = (c: Record<string, string>) =>
  Object.entries(c).map(([k, v]) => `--${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}:${v};`).join("");
const THEME = `:root{${vars(BRAND.colors.light)}--display:${BRAND.fonts.display};--sans:${BRAND.fonts.sans};}
@media (prefers-color-scheme: dark){:root{${vars(BRAND.colors.dark)}}}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-AU">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={BRAND.fonts.href} />
        <style dangerouslySetInnerHTML={{ __html: THEME }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
