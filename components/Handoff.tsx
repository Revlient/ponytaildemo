"use client";

import { useState } from "react";
import { BRAND, HANDOFF } from "@/config/settings";
import { shadeByCode, sizeById, styleById, type ShadeCode } from "@/lib/catalog";
import type { Look } from "@/lib/looks";

type Match = { shade: ShadeCode; backup?: ShadeCode; confidence: number; look?: Look } | null;

// Stylist hand-off: WhatsApp (WHATSAPP_NUMBER) with the match pre-written, or the enquiry page.
// Optional phone/email capture when HANDOFF.leadCapture is on and LEAD_WEBHOOK_URL is set.
export default function Handoff({ whatsapp, leadCapture, match }: { whatsapp: string | null; leadCapture: boolean; match: Match }) {
  const text = summary(match);
  const href = whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}` : HANDOFF.enquiryUrl;
  return (
    <div className="handoff">
      <a className="btn btn-dark btn-block" href={href} target="_blank" rel="noopener noreferrer">
        {whatsapp ? "Ask a stylist on WhatsApp" : "Ask a stylist"}
      </a>
      <p className="small muted">{whatsapp ? "Opens WhatsApp with your match filled in. Add your photo in the chat if you like." : "Send our team your match and they'll double-check it."}</p>
      {leadCapture && <LeadForm match={match} />}
    </div>
  );
}

function summary(m: Match) {
  const lines = [`Hi ${BRAND.name}! I just used the AI try-on.`];
  if (m) {
    const s = shadeByCode(m.shade);
    if (s) lines.push(`My match: ${s.name} (${s.code}), ${m.confidence}% confidence`);
    const b = m.backup && shadeByCode(m.backup);
    if (b) lines.push(`Also close: ${b.name} (${b.code})`);
    const size = m.look && sizeById(m.look.size);
    if (m.look && size) lines.push(`Look I liked: ${size.name}, ${m.look.inches} inch, ${styleById(m.look.style)?.name ?? ""}`);
    lines.push("Could a stylist double-check my shade?");
  } else {
    lines.push("Could a stylist help me find my shade?");
  }
  return lines.join("\n");
}

function LeadForm({ match }: { match: Match }) {
  const [value, setValue] = useState("");
  const [consent, setConsent] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [msg, setMsg] = useState("");
  const ask = HANDOFF.leadCapture.ask;
  const label = ask === "phone" ? "Mobile number" : ask === "email" ? "Email" : "Mobile or email";

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setState("sending");
    const isEmail = value.includes("@");
    const res = await fetch("/api/lead", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        ...(isEmail ? { email: value } : { phone: value }),
        consent,
        match: match && { shade: match.shade, backup: match.backup, size: match.look?.size, inches: match.look?.inches, confidence: match.confidence },
      }),
    }).catch(() => null);
    const data = await res?.json().catch(() => ({}));
    if (res?.ok) setState("sent");
    else {
      setState("error");
      setMsg(data?.error || "Couldn't send. Please try WhatsApp.");
    }
  }

  if (state === "sent") return <p className="small ok-text" role="status">Thanks! A stylist will be in touch.</p>;
  return (
    <form className="lead" onSubmit={send}>
      <label htmlFor="lead-contact" className="small">Or have a stylist contact you</label>
      <input id="lead-contact" value={value} onChange={(e) => setValue(e.target.value)} placeholder={label} autoComplete={ask === "email" ? "email" : "tel"} inputMode={ask === "phone" ? "tel" : ask === "email" ? "email" : "text"} required />
      <label className="consent small">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
        <span>{BRAND.name} can contact me about my match.</span>
      </label>
      <button className="btn btn-ghost btn-block" disabled={state === "sending" || !consent}>{state === "sending" ? "Sending…" : "Send my match"}</button>
      {state === "error" && <p className="small err-text" role="alert">{msg}</p>}
    </form>
  );
}
