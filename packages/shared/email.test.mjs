import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { confirmationEmail } from "./email.js";

const dictionary = async (locale) => JSON.parse(await readFile(new URL(`./dictionaries/${locale}.json`, import.meta.url), "utf8")).content;

test("confirmation emails use the registrant's language, fill every value and escape names", async () => {
  const event = { title_fr: "Tournoi FC", title_en: "FC Cup", starts_at: "2026-12-12T13:00:00Z", location: "ESISA, Fès" };
  const email = confirmationEmail({
    event,
    registration: { name: "<b>Sami</b>", team_name: null, locale: "en" },
    copy: await dictionary("en"),
    siteUrl: "https://esisa-gaming.club/en",
    logoUrl: "https://esisa-gaming.club/brand/logo-email.png",
  });

  assert.equal(email.subject, "Your place is confirmed: FC Cup");
  assert.doesNotMatch(email.text + email.html, /\{\w+\}/);
  assert.match(email.html, /&#60;b&#62;Sami/);
  assert.doesNotMatch(email.html, /<b>Sami/);
  assert.match(email.text, /OUEDGHIRI Abdelaziz \(\+212 644 950 566\)/);

  const french = confirmationEmail({ event, registration: { name: "Sami", locale: "fr" }, copy: await dictionary("fr"), siteUrl: "x", logoUrl: "y" });
  assert.equal(french.subject, "Ta place est confirmée : Tournoi FC");
  assert.match(french.html, /<html lang="fr">/);
});
