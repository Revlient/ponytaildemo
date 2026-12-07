// Sample catalogue for the demo. Swap shades, products and prices for the client's real range.
// Everything the AI uses (shade descriptions, product styles) is defined here, server and client share it.

export const BRAND = {
  name: "Maison Mane",
  tagline: "Clip-in ponytails, matched to you",
  currency: "₹",
  locale: "en-IN",
  builtBy: "Revlient",
};

export type ShadeCode =
  | "1" | "1B" | "2" | "4" | "6" | "8" | "10" | "33" | "B4-27" | "18" | "24" | "60";

export type Shade = {
  code: ShadeCode;
  label: string; // printed code, e.g. "#1B"
  name: string;
  family: "Black" | "Brown" | "Red" | "Blended" | "Blonde";
  stops: [string, string, string]; // root shadow, mid, highlight
  prompt: string; // how the image model should read this shade
};

export const SHADES: Shade[] = [
  { code: "1", label: "#1", name: "Jet Black", family: "Black", stops: ["#0b0b0e", "#1d1d23", "#34343d"], prompt: "deep jet black with a glossy cool blue-black sheen" },
  { code: "1B", label: "#1B", name: "Natural Black", family: "Black", stops: ["#150f0d", "#251b17", "#3d2e27"], prompt: "soft natural black with very dark brown undertones" },
  { code: "2", label: "#2", name: "Espresso", family: "Brown", stops: ["#211510", "#36231a", "#523829"], prompt: "darkest espresso brown, almost black in shade, brown in sunlight" },
  { code: "4", label: "#4", name: "Chocolate", family: "Brown", stops: ["#382215", "#52341f", "#704c30"], prompt: "rich medium-dark chocolate brown" },
  { code: "6", label: "#6", name: "Chestnut", family: "Brown", stops: ["#57311e", "#74442a", "#965d3c"], prompt: "warm chestnut brown with reddish-golden warmth" },
  { code: "8", label: "#8", name: "Ash Brown", family: "Brown", stops: ["#4b3e36", "#665449", "#836f61"], prompt: "cool ash light brown with no red or orange tones" },
  { code: "10", label: "#10", name: "Caramel", family: "Brown", stops: ["#764b29", "#9a6a3e", "#bd8c57"], prompt: "warm caramel, a golden light brown" },
  { code: "33", label: "#33", name: "Auburn", family: "Red", stops: ["#561c12", "#7d2c1c", "#a3452c"], prompt: "deep auburn, a rich red-brown" },
  { code: "B4-27", label: "#4/27", name: "Caramel Balayage", family: "Blended", stops: ["#3a2417", "#9a6a3e", "#d8ad74"], prompt: "balayage: chocolate brown at the top melting into caramel and honey-blonde lengths and ends" },
  { code: "18", label: "#18", name: "Ash Blonde", family: "Blonde", stops: ["#857561", "#a8977f", "#c8b89f"], prompt: "cool dark ash blonde with beige undertones" },
  { code: "24", label: "#24", name: "Honey Blonde", family: "Blonde", stops: ["#a3763f", "#c79a5e", "#e3bf84"], prompt: "warm golden honey blonde" },
  { code: "60", label: "#60", name: "Platinum", family: "Blonde", stops: ["#c9bead", "#e2dacb", "#f4f0e7"], prompt: "icy platinum blonde, almost white" },
];

export const SHADE_CODES = SHADES.map((s) => s.code) as [ShadeCode, ...ShadeCode[]];

export type Texture = "sleek" | "wave" | "curl";

export type Product = {
  id: Texture;
  name: string;
  short: string;
  blurb: string;
  prompt: string; // texture description for the image model
  lengths: { inches: 18 | 22 | 26; price: number; grams: number }[];
};

export const PRODUCTS: Product[] = [
  {
    id: "sleek",
    name: "The Sleek Wrap",
    short: "Poker-straight, glossy",
    blurb: "A wrap-around clip-in pony with a mirror finish. The one for slicked-back buns gone long.",
    prompt: "sleek, glossy, poker-straight ponytail with smooth, blunt-tapered ends",
    lengths: [
      { inches: 18, price: 3299, grams: 120 },
      { inches: 22, price: 3999, grams: 140 },
      { inches: 26, price: 4799, grams: 160 },
    ],
  },
  {
    id: "wave",
    name: "The Body Wave",
    short: "Soft, full S-waves",
    blurb: "Loose, swingy waves with real volume. Reads as a blow-dry that lasted all day.",
    prompt: "voluminous ponytail with loose, soft S-shaped body waves and movement",
    lengths: [
      { inches: 18, price: 3599, grams: 120 },
      { inches: 22, price: 4299, grams: 140 },
      { inches: 26, price: 5099, grams: 160 },
    ],
  },
  {
    id: "curl",
    name: "The Bouncy Curl",
    short: "Defined spiral curls",
    blurb: "Springy spirals that hold their shape. Blends best with naturally wavy or curly hair.",
    prompt: "full, bouncy ponytail of defined spiral curls",
    lengths: [
      { inches: 18, price: 3799, grams: 130 },
      { inches: 22, price: 4499, grams: 150 },
      { inches: 26, price: 5299, grams: 170 },
    ],
  },
];

export const LENGTH_FALL: Record<number, string> = {
  18: "the middle of the back, around the shoulder blades",
  22: "the lower back",
  26: "the waist / top of the hips",
};

export const shadeByCode = (code: string) => SHADES.find((s) => s.code === code);
export const productById = (id: string) => PRODUCTS.find((p) => p.id === id);
export const priceFor = (id: Texture, inches: number) =>
  productById(id)?.lengths.find((l) => l.inches === inches)?.price ?? 0;

export const formatPrice = (n: number) =>
  `${BRAND.currency}${n.toLocaleString(BRAND.locale)}`;

export function shadeGradient(s: Shade, angle = 180) {
  return `linear-gradient(${angle}deg, ${s.stops[0]} 0%, ${s.stops[1]} 48%, ${s.stops[2]} 100%)`;
}
