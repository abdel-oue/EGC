import { colors, display, emailLayout, escape, fill } from "@egc/shared/email.js";

// Registration codes: HMAC-SHA256(secret, "email:eventId:slot"), first 32 bits mod 1e6.
// Must match public.registration_code() in supabase/migrations/20261124000000_verified_registrations.sql.

export function codeSlot(now = Date.now()) {
  return Math.floor(now / 600000);
}

export async function registrationCode(secret, email, eventId, slot) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(`${email}:${eventId}:${slot}`));
  return String(new DataView(signature).getUint32(0) % 1000000).padStart(6, "0");
}

// Email clients ignore stylesheets and SVG, so the shared layout uses tables, inline styles and a PNG logo.
export function codeEmail({ code, event, copy, siteUrl, logoUrl }) {
  const values = { code, event };
  const text = (template) => escape(fill(template, values));

  return {
    subject: fill(copy.codeEmailSubject, values),
    text: [
      fill(copy.codeEmailTitle, values),
      fill(copy.codeEmailIntro, values),
      code,
      fill(copy.codeEmailExpiry, values),
      fill(copy.codeEmailIgnore, values),
      `ESISA Gaming Club · ${copy.codeEmailTagline}\n${siteUrl}`,
      copy.codeEmailAuto,
    ].join("\n\n"),
    html: emailLayout({
      locale: siteUrl.endsWith("/en") ? "en" : "fr",
      subject: fill(copy.codeEmailSubject, values),
      preview: fill(copy.codeEmailPreview, values),
      eyebrow: event,
      title: fill(copy.codeEmailTitle, values),
      content: `<p style="margin:0 0 24px;font-size:16px;line-height:1.6;">${text(copy.codeEmailIntro)}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td align="center" style="background:${colors.night};padding:24px 24px 24px 36px;font-family:${display};font-size:40px;font-weight:700;letter-spacing:12px;color:${colors.accent};">${code}</td>
    </tr></table>
    <p style="margin:24px 0 8px;font-size:15px;line-height:1.6;">${text(copy.codeEmailExpiry)}</p>
    <p style="margin:0;font-size:13px;line-height:1.6;color:${colors.muted};">${text(copy.codeEmailIgnore)}</p>`,
      copy,
      siteUrl,
      logoUrl,
    }),
  };
}
