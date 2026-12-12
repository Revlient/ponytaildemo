// ─────────────────────────────────────────────────────────────────────────────
// OG Ponytail try-on settings. Everything the team can change lives in this file.
//
//   brand      name, logo, colours, fonts             (PLACEHOLDER until brand assets arrive)
//   shades     launch shades: code, name, swatch, prompt text, reference photo
//                                                     (PLACEHOLDER until the shade chart arrives)
//   sizes      the 6 volume sizes and their Shopify product handles
//   lengths    lengths and where each one falls on the back
//   styles     the finishes we can render (the product ships straight; these are styling)
//   rules      stylist rules for shade, size and length
//   limits / costs / quality / handoff
//
// Prices, variant ids and stock are NOT kept here: they come from Shopify at runtime.
// Secrets (tokens, phone numbers, budgets) are env vars, see README.
// ─────────────────────────────────────────────────────────────────────────────

export const BRAND = {
  name: "OG Ponytail",
  // PLACEHOLDER: tagline, logo and colours until OG Ponytail sends brand assets.
  tagline: "Clip-in ponytails, matched to your hair",
  logo: null as null | { src: string; width: number; height: number; alt: string }, // e.g. { src: "/brand/og-logo.svg", ... }
  placeholder: true,
  currency: "AUD",
  locale: "en-AU",
  colors: {
    light: { bg: "#faf7f4", ink: "#1d1a19", muted: "#6b625e", card: "#ffffff", tint: "#f2ece7", accent: "#1d1a19", accentInk: "#ffffff", accentSoft: "rgba(29, 26, 25, 0.08)", highlight: "#b8875a" },
    dark: { bg: "#141211", ink: "#f3eeea", muted: "#b3aaa4", card: "#1d1a19", tint: "#191615", accent: "#f3eeea", accentInk: "#141211", accentSoft: "rgba(243, 238, 234, 0.12)", highlight: "#d4a77c" },
  },
  fonts: {
    // PLACEHOLDER fonts (Google Fonts). Swap the URL and families for the brand's own.
    href: "https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Manrope:wght@400;500;600;700&display=swap",
    display: '"Fraunces", Georgia, serif',
    sans: '"Manrope", ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif',
  },
  provider: { name: "Revlient", url: "https://revlient.com" },
} as const;

// Colour "reflect" axis the stylist rules use. Order matters: neighbours are close.
export const REFLECTS = ["ash", "beige", "neutral", "golden", "copper", "red"] as const;
export type Reflect = (typeof REFLECTS)[number];
export const DIMENSIONS = ["solid", "highlighted", "balayage", "ombre"] as const;
export type Dimension = (typeof DIMENSIONS)[number];

export type ShadeDef = {
  code: string; // OG Ponytail shade code, shown to customers and sent to stylists
  name: string; // must match the Shopify "OG Shade" option value (case-insensitive)
  swatch: readonly [string, string, string]; // root shadow, mid, highlight
  level: number; // 1 = black … 10 = lightest blonde, mid-lengths
  reflect: Reflect;
  dimension: Dimension;
  prompt: string; // how the image model should read this shade
  referenceImage?: string; // back-view product photo, https URL (Shopify CDN) or /public path
  shadeProductHandle?: string; // the per-shade product, so its page can preselect it
  placeholder?: boolean;
};

// PLACEHOLDER launch shades (8). Names follow the live store; codes, levels, swatches, prompts and
// reference photos are our estimates until OG Ponytail's shade chart and photos arrive.
export const SHADES = [
  { code: "1A", name: "Off Black", swatch: ["#120e0d", "#1f1917", "#352b27"], level: 1.5, reflect: "neutral", dimension: "solid", prompt: "soft off-black, a natural black with very dark brown undertones, not blue-black", shadeProductHandle: "1a-off-black", placeholder: true },
  { code: "1B", name: "Dark Brown", swatch: ["#1d130f", "#2f2019", "#4a3427"], level: 2.5, reflect: "neutral", dimension: "solid", prompt: "darkest brown, reads almost black indoors and deep brown in daylight", shadeProductHandle: "1b-dark-brown", placeholder: true },
  { code: "14", name: "Brunette", swatch: ["#33200f", "#4d321d", "#6e4b2f"], level: 4, reflect: "golden", dimension: "solid", prompt: "rich medium brunette with a soft warm glow", shadeProductHandle: "14-brunette", placeholder: true },
  { code: "8", name: "Light Brown", swatch: ["#4f3a2a", "#6d533e", "#8d7057"], level: 5.5, reflect: "neutral", dimension: "solid", prompt: "neutral light brown, no red or orange", shadeProductHandle: "8-light-brown", placeholder: true },
  { code: "HB", name: "Honey Bronde", swatch: ["#4a3020", "#8a6441", "#c49a66"], level: 6, reflect: "golden", dimension: "balayage", prompt: "bronde balayage: light brown at the top blending into warm honey-blonde lengths and ends", shadeProductHandle: "honey-bronde-ponytail", placeholder: true },
  { code: "CB", name: "Caramel Blonde", swatch: ["#7a5232", "#a6774a", "#c99c68"], level: 7, reflect: "golden", dimension: "solid", prompt: "warm caramel blonde, a golden dark blonde", shadeProductHandle: "caramel-blonde-ponytail", placeholder: true },
  { code: "BB", name: "Beige Blonde", swatch: ["#9a8467", "#bba584", "#d8c6a6"], level: 8, reflect: "beige", dimension: "solid", prompt: "soft beige blonde, neutral-cool with no yellow or brass", shadeProductHandle: "beige-blonde-ponytail", placeholder: true },
  { code: "PB", name: "Platinum Blonde", swatch: ["#c7bdab", "#e0d8c9", "#f3efe6"], level: 10, reflect: "ash", dimension: "solid", prompt: "icy platinum blonde, almost white, cool", shadeProductHandle: "platinum-blonde-ponytail", placeholder: true },
] as const satisfies readonly ShadeDef[];

export type ShadeCode = (typeof SHADES)[number]["code"];

export type SizeDef = {
  id: string;
  name: string;
  grams: number;
  handle: string; // Shopify product handle; its options are OG Shade × Ponytail Length
  lengths: readonly number[]; // inches this size is sold in (Shopify stock filters further)
  volume: string; // how the image model should read the volume
  blurb: string;
};

// The 6 sizes as listed on the live store (Dec 2026). Confirm with OG Ponytail.
export const SIZES = [
  { id: "lite", name: "Lite OG", grams: 20, handle: "lite-og", lengths: [8], volume: "a short, light ponytail with a subtle boost of volume", blurb: "Subtle boost" },
  { id: "petite", name: "Petite OG", grams: 35, handle: "petite-og-12-inch-35-grams", lengths: [12], volume: "a natural-looking ponytail with a gentle boost of volume", blurb: "Natural boost" },
  { id: "mini", name: "Mini OG", grams: 50, handle: "mini-og-50-grams", lengths: [14, 16, 18, 20, 22], volume: "everyday volume, a believable step up from fine natural hair", blurb: "Everyday volume, great for very fine hair" },
  { id: "slim", name: "Slim OG", grams: 80, handle: "slim-og", lengths: [14, 16, 18, 20, 22], volume: "fuller everyday volume", blurb: "Fuller everyday pony" },
  { id: "goldilocks", name: "Goldilocks OG", grams: 110, handle: "goldilocks-og", lengths: [14, 16, 18, 20, 22], volume: "thick, lush, luxe volume", blurb: "Thick and lush" },
  { id: "goddess", name: "Goddess OG", grams: 140, handle: "goddess-og", lengths: [16, 18, 20, 22], volume: "maximum volume, very thick and full", blurb: "Max volume" },
] as const satisfies readonly SizeDef[];

export type SizeId = (typeof SIZES)[number]["id"];

// Where each length falls, measured from a mid-height tie.
export const LENGTHS: Record<number, string> = {
  8: "just past the nape of the neck",
  12: "the top of the shoulder blades",
  14: "the shoulder blades",
  16: "just below the shoulder blades",
  18: "the middle of the back",
  20: "the lower back",
  22: "the small of the back, near the waist",
};

// Finishes we render. The ponytails ship straight; waves and curls are heat styling.
// CONFIRM with OG Ponytail which finishes they're happy to show.
export const STYLES = [
  { id: "sleek", name: "Sleek straight", prompt: "sleek, glossy, straight ponytail with smooth, softly tapered ends", suits: ["straight"] },
  { id: "waves", name: "Soft waves", prompt: "ponytail styled in loose, soft S-shaped waves with movement", suits: ["wavy"] },
  { id: "curls", name: "Bouncy curls", prompt: "ponytail styled in full, bouncy, defined curls", suits: ["curly", "coily"] },
] as const;

export type StyleId = (typeof STYLES)[number]["id"];

export const GOALS = [
  { id: "everyday", label: "Everyday", note: "Natural, believable" },
  { id: "glam", label: "Glam volume", note: "Fuller, one size up" },
  { id: "long", label: "Extra long", note: "Longest lengths" },
] as const;
export type Goal = (typeof GOALS)[number]["id"];

// ── Stylist rules (PLACEHOLDER weights until OG Ponytail's stylists review them) ──
export const RULES = {
  shade: {
    // Score = weighted distance; lowest wins.
    weights: { level: 1, reflect: 0.45, dimension: 0.5 },
    // Extra penalty per level when a shade is LIGHTER than the hair: darker blends more forgivingly.
    lighterPenalty: 0.35,
    // Show the backup shade as "also close" when its score is within this gap of the best.
    closeGap: 0.6,
    // Below this colour-reading confidence (0-100) we nudge the customer to talk to a stylist.
    stylistCheckBelow: 60,
    // Hand-written rules. `bonus` is subtracted from the shade's score when every condition matches.
    overrides: [
      { when: { dimension: ["balayage", "highlighted", "ombre"], level: [4.5, 7.5] }, prefer: "HB", bonus: 0.6, why: "Blended brown-to-blonde hair suits the bronde balayage." },
    ] as { when: { dimension?: Dimension[]; reflect?: Reflect[]; level?: [number, number] }; prefer: ShadeCode; bonus: number; why: string }[],
  },
  size: {
    byThickness: { fine: "mini", medium: "slim", thick: "goldilocks" } as Record<"fine" | "medium" | "thick", SizeId>,
    // Glam goal steps up one size (Mini → Slim → Goldilocks → Goddess).
    glamStepUp: 1,
  },
  length: {
    byGoal: { everyday: 16, glam: 18, long: 22 } as Record<Goal, number>,
  },
} as const;

// ── Costs (US$, estimates used for the spend cap; real Gateway cost is logged when available) ──
export const COSTS = {
  analysisUsd: 0.01,
  imageUsd: 0.07, // 1 analysis + 3 images ≈ US$0.22 per try-on
};

// ── Limits ──
export const LIMITS = {
  analysesPerHour: 5, // per customer
  analysesPerDay: 12,
  rendersPerTryOn: 9, // 3 looks + shade switches and retries
  tryOnTtlSeconds: 60 * 60,
  leadsPerHour: 5,
};

// ── In-browser photo quality check (runs before upload) ──
export const QUALITY = {
  minSidePx: 480,
  blurBlock: 12, // Laplacian variance below this: too blurry, retake
  blurWarn: 30,
  darkBlock: 40, // mean luminance 0-255
  darkWarn: 70,
  brightBlock: 235,
  clippedWarn: 0.25, // share of blown-out or crushed pixels
};

// ── Stylist hand-off ──
export const HANDOFF = {
  // WhatsApp number comes from env WHATSAPP_NUMBER. Without it we fall back to this enquiry page.
  enquiryUrl: "https://ogponytail.com.au/pages/contact", // PLACEHOLDER: confirm the contact page
  // Optional phone/email capture. Off by default; needs LEAD_WEBHOOK_URL to send anywhere.
  leadCapture: { enabled: false, ask: "phone-or-email" as "phone" | "email" | "phone-or-email" },
};

// Shopify option names on the per-size products.
export const SHOPIFY_OPTIONS = {
  shade: "OG Shade",
  length: "Ponytail Length",
  lengthValue: (inches: number) => `${inches} inch`,
};
