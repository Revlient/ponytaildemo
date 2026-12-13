import { createGoogleGenerativeAI } from "@ai-sdk/google";
import type { LanguageModel } from "ai";

// Which AI provider runs the models.
// With GOOGLE_GENERATIVE_AI_API_KEY set, calls go straight to Google's Gemini API (Nano Banana for images).
// Otherwise they go through Vercel AI Gateway using the "google/..." ids.
const googleKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY || "";
const google = googleKey ? createGoogleGenerativeAI({ apiKey: googleKey }) : null;

export const provider = google ? "google" : "gateway";

// Gateway ids look like "google/gemini-3-flash"; Google's own API wants "gemini-3-flash".
export function model(id: string): LanguageModel {
  if (!google) return id;
  return google(id.replace(/^google\//, ""));
}
