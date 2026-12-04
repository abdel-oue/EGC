// Transactional emails sent through Resend by both apps (registration codes, place confirmations).
// Relative import so node:test can load this module too.
import { paymentContacts, socials } from "./club.js";
import { eventDate } from "./i18n.js";

export const escape = (value) => String(value).replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

export const colors = { offwhite: "#F5F3EF", night: "#0E0E10", accent: "#E35205", graphite: "#2A2A2E", muted: "#6B6B70" };
export const display = "'Space Grotesk', Arial, Helvetica, sans-serif";
const body = "Inter, Arial, Helvetica, sans-serif";

export function fill(template, values) {
  return Object.entries(values).reduce((text, [key, value]) => text.replaceAll(`{${key}}`, value), template);
}

// Email clients ignore stylesheets and SVG, so the layout uses tables, inline styles and a PNG logo.
// content: trusted HTML built by the caller with escaped values.
export function emailLayout({ locale, subject, preview, eyebrow, title, content, copy, siteUrl, logoUrl }) {
  const link = (href, label) => `<a href="${escape(href)}" style="color:${colors.offwhite};text-decoration:underline;">${label}</a>`;

  return `<!doctype html>
<html lang="${locale === "en" ? "en" : "fr"}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${escape(subject)}</title></head>
<body style="margin:0;padding:0;background:${colors.offwhite};">
<div style="display:none;max-height:0;overflow:hidden;">${escape(preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${colors.offwhite};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
  <tr><td align="center" style="background:${colors.night};padding:32px 24px;">
    <a href="${escape(siteUrl)}"><img src="${escape(logoUrl)}" width="220" alt="ESISA Gaming Club" style="display:block;width:220px;max-width:100%;height:auto;border:0;"></a>
  </td></tr>
  <tr><td style="background:${colors.accent};height:4px;line-height:4px;font-size:0;">&nbsp;</td></tr>
  <tr><td style="background:#FFFFFF;padding:40px 32px;font-family:${body};color:${colors.graphite};">
    <p style="margin:0 0 12px;font-family:${display};font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${colors.accent};">${escape(eyebrow)}</p>
    <h1 style="margin:0 0 16px;font-family:${display};font-size:28px;line-height:1.2;font-weight:700;text-transform:uppercase;color:${colors.night};">${escape(title)}</h1>
    ${content}
  </td></tr>
  <tr><td style="background:${colors.graphite};padding:28px 32px;font-family:${body};color:${colors.offwhite};font-size:13px;line-height:1.7;">
    <p style="margin:0 0 4px;font-family:${display};font-size:15px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">ESISA Gaming Club</p>
    <p style="margin:0 0 16px;">${escape(copy.codeEmailTagline)}</p>
    <p style="margin:0 0 16px;">${link(siteUrl, "esisa-gaming.club")} &nbsp;·&nbsp; ${link(socials.instagram, "Instagram")} &nbsp;·&nbsp; ${link(socials.discord, "Discord")} &nbsp;·&nbsp; ${link(socials.twitch, "Twitch")}</p>
    <p style="margin:0;font-size:11px;color:#B5B3AF;">${escape(copy.codeEmailAuto)}</p>
  </td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

const paragraph = (text) => `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;">${escape(text)}</p>`;

// "Your place is confirmed", sent by staff from the admin. copy: the registrant's dictionary content.
export function confirmationEmail({ event, registration, copy, siteUrl, logoUrl }) {
  const locale = registration.locale === "en" ? "en" : "fr";
  const values = {
    event: (locale === "en" && event.title_en) || event.title_fr,
    date: eventDate(event.starts_at, locale),
    location: event.location,
    name: registration.team_name || registration.name,
    contacts: paymentContacts.map((contact) => `${contact.name} (${contact.display})`).join(", "),
  };
  const lines = [copy.confirmEmailIntro, copy.confirmEmailCheckin, copy.confirmEmailQuestions].map((line) => fill(line, values));
  const subject = fill(copy.confirmEmailSubject, values);

  return {
    subject,
    text: [fill(copy.confirmEmailTitle, values), ...lines, `ESISA Gaming Club · ${copy.codeEmailTagline}\n${siteUrl}`, copy.codeEmailAuto].join("\n\n"),
    html: emailLayout({
      locale,
      subject,
      preview: fill(copy.confirmEmailPreview, values),
      eyebrow: values.event,
      title: fill(copy.confirmEmailTitle, values),
      content: lines.map(paragraph).join(""),
      copy,
      siteUrl,
      logoUrl,
    }),
  };
}

// Up to 100 emails in one Resend request (one Worker subrequest however many are confirmed at once).
export async function sendEmails(emails) {
  const response = await fetch("https://api.resend.com/emails/batch", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(emails.map(({ to, subject, text, html }) => ({ from: process.env.RESEND_FROM, to: [to], subject, text, html }))),
  });

  if (!response.ok) {
    console.error("Resend batch failed", response.status, await response.text());
  }

  return response.ok;
}

export async function sendEmail({ to, subject, text, html }) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: process.env.RESEND_FROM, to: [to], subject, text, html }),
  });

  if (!response.ok) {
    console.error("Resend failed", response.status, await response.text());
  }

  return response.ok;
}
