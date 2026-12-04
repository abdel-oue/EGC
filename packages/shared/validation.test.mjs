import test from "node:test";
import assert from "node:assert/strict";
import { validateContact, validateEventRegistration, validateForm, formOpen, registrationFull, registrationOpen } from "./validation.js";
import { validateResource } from "./resources.js";
import { casablancaDateTime, dateTimeInput } from "./dates.js";

const now = Date.parse("2026-10-23T12:00:00Z");
const base = {
  id: "event",
  game: "valorant",
  status: "published",
  registration_enabled: true,
  starts_at: "2026-10-24T18:00:00Z",
  entry_type: "team",
  player_count: 2,
  substitute_count: 1,
  allow_any_email: true,
};

function registration(event, includeSubstitute = false) {
  const form = new FormData();
  form.set("name", "Player Example");
  form.set("email", "PLAYER@EXAMPLE.COM");
  form.set("discord", "player.example");
  form.set("phone", "06 12 34 56 78");
  form.set("code", "012345");
  form.set("intent", "confirm");
  form.set("team_name", "EGC Duo");
  form.set("rules", "on");
  form.set("school", "other");
  form.set("school_other", "EMSI Fès");
  form.set("age", "20");
  const count = event.entry_type === "individual" ? 1 : event.player_count;

  for (let index = 0; index < count + (includeSubstitute ? 1 : 0); index += 1) {
    form.set(`player_${index}_name`, `Player ${index}`);
    form.set(`player_${index}_handle`, `Player${index}#EGC`);
    form.set(`player_${index}_rank`, "gold");
  }

  return form;
}

test("forms normalize phones, enforce required fields and options, and respect closing", () => {
  const definition = {
    id: "form",
    status: "published",
    closes_at: "2026-11-21T00:00:00+01:00",
    fields: [
      { name: "whatsapp", type: "phone", required: true },
      { name: "platform", type: "choice", required: true, options: [{ value: "ps5" }] },
      { name: "school", type: "text", required: false },
      { name: "consent", type: "consent", required: true },
    ],
  };
  const form = new FormData();
  form.set("whatsapp", "00212 6-12.34(56)78");
  form.set("platform", "ps5");
  form.set("consent", "on");
  form.set("locale", "en");
  const { data, errors } = validateForm(form, definition, now);
  assert.deepEqual(errors, {});
  assert.deepEqual(data, { form_id: "form", locale: "en", answers: { whatsapp: "+212612345678", platform: "ps5", consent: true } });

  form.set("whatsapp", "12345");
  form.set("platform", "switch");
  form.delete("consent");
  assert.deepEqual(Object.keys(validateForm(form, definition, now).errors), ["whatsapp", "platform", "consent"]);

  const after = Date.parse("2026-11-21T00:00:00+01:00");
  assert.equal(formOpen(definition, now), true);
  assert.equal(formOpen(definition, after), false);
  assert.deepEqual(validateForm(form, definition, after).errors, { form: "closed" });
  assert.equal(formOpen({ ...definition, status: "archived" }, now), false);
  assert.equal(formOpen(null, now), false);
});

test("contact validates input, normalizes email and bounds message size", () => {
  const form = new FormData();
  form.set("name", "Club Member");
  form.set("email", "  PLAYER@EXAMPLE.COM  ");
  form.set("subject", "Partenariat");
  form.set("message", "Une question pour le bureau.");
  assert.deepEqual(validateContact(form).errors, {});
  assert.equal(validateContact(form).data.email, "player@example.com");
  form.set("message", "a".repeat(5001));
  form.set("email", "invalid");
  assert.deepEqual(Object.keys(validateContact(form).errors).sort(), ["email", "message"]);
});

for (const count of [1, 2, 5]) {
  test(`validates ${count}-player entries and optional substitutes`, () => {
    const event = { ...base, entry_type: count === 1 ? "individual" : "team", player_count: count };

    for (const includeSubstitute of [false, true]) {
      const result = validateEventRegistration(registration(event, includeSubstitute), event, now);
      assert.deepEqual(result.errors, {});
      assert.equal(result.data.players.length, count + Number(includeSubstitute));
      assert.equal(result.data.email, "player@example.com");
      assert.equal(result.data.team_name, count === 1 ? null : "EGC Duo");
    }
  });
}

test("rejects incomplete substitutes, duplicate handles, invalid ranks and missing rules", () => {
  const form = registration(base);
  form.set("player_2_name", "Incomplete substitute");
  form.set("player_1_handle", "player0#egc");
  form.set("player_0_rank", "invented");
  form.delete("rules");
  const { errors } = validateEventRegistration(form, base, now);
  assert.equal(errors.player_1_handle, "duplicate");
  assert.equal(errors.player_0_rank, "invalid");
  assert.equal(errors.player_2_handle, "invalid");
  assert.equal(errors.rules, "invalid");
});

test("other games accept game handles without Valorant rank requirements", () => {
  const event = { ...base, game: "minecraft", entry_type: "individual", player_count: 1 };
  const form = registration(event);
  form.set("player_0_handle", "MinecraftPlayer");
  form.delete("player_0_rank");
  assert.deepEqual(validateEventRegistration(form, event, now).errors, {});
});

test("solo FC entries need only the registrant, a school email, a phone and a code", () => {
  const event = { ...base, game: "fc", entry_type: "individual", player_count: 1, substitute_count: 0, allow_any_email: false };
  const form = new FormData();
  form.set("name", "Sami Fc");
  form.set("email", "Sami@ESISA.ac.ma");
  form.set("phone", "07 12 34 56 78");
  form.set("code", "123456");
  form.set("intent", "confirm");
  form.set("rules", "on");
  const { data, errors } = validateEventRegistration(form, event, now);
  assert.deepEqual(errors, {});
  assert.equal(data.phone, "+212712345678");
  assert.equal(data.discord, null);
  assert.deepEqual(data.players, [{ name: "Sami Fc", handle: "Sami Fc", sub: false }]);
  assert.equal(data.school, "ESISA");

  form.set("email", "sami@gmail.com");
  form.set("school", "other");
  form.set("school_other", "ENSA Fès");
  form.set("age", "19");
  form.set("phone", "12");
  form.set("code", "12a456");
  assert.deepEqual(validateEventRegistration(form, event, now).errors, { email: "domain", phone: "invalid", code: "invalid" });
  assert.deepEqual(validateEventRegistration(form, { ...event, allow_any_email: true }, now).errors, { phone: "invalid", code: "invalid" });
  form.set("intent", "send");
  assert.deepEqual(validateEventRegistration(form, { ...event, allow_any_email: true }, now).errors, { phone: "invalid" });
});

test("school is ESISA (school address required) or another school's name", () => {
  const event = { ...base, game: "fc", entry_type: "individual", player_count: 1, substitute_count: 0 };
  const form = registration(event);
  assert.equal(validateEventRegistration(form, event, now).data.school, "EMSI Fès");
  form.set("school_other", "x");
  assert.equal(validateEventRegistration(form, event, now).errors.school_other, "invalid");
  // A listed Fès school needs no typed name; players from other schools give their age.
  form.set("school", "ensa");
  assert.deepEqual(validateEventRegistration(form, event, now).errors, {});
  assert.equal(validateEventRegistration(form, event, now).data.school, "USMBA · ENSA Fès");
  assert.equal(validateEventRegistration(form, event, now).data.age, 20);
  assert.equal(validateEventRegistration(form, event, now).data.school_tag, "ENSA");
  // Another school: the tag is the one the player typed, if any.
  form.set("school", "other");
  form.set("school_other", "EMSI Fès");
  assert.equal(validateEventRegistration(form, event, now).data.school_tag, null);
  form.set("school_tag", "emsi");
  assert.equal(validateEventRegistration(form, event, now).data.school_tag, "EMSI");
  form.set("school_tag", "E.M.S.I");
  assert.equal(validateEventRegistration(form, event, now).errors.school_tag, "invalid");
  form.delete("school_tag");
  for (const age of ["", "12", "20.5", "abc"]) {
    form.set("age", age);
    assert.equal(validateEventRegistration(form, event, now).errors.age, "invalid");
  }
  form.set("age", "20");
  form.set("school", "esisa");
  assert.equal(validateEventRegistration(form, event, now).errors.email, "domain");
  form.set("email", "player@esisa.ac.ma");
  assert.deepEqual(validateEventRegistration(form, event, now).errors, {});
  assert.equal(validateEventRegistration(form, event, now).data.school, "ESISA");
  assert.equal(validateEventRegistration(form, event, now).data.age, null);
  assert.equal(validateEventRegistration(form, event, now).data.school_tag, null);
  form.delete("school");
  assert.equal(validateEventRegistration(form, event, now).errors.school, "invalid");
});

test("registration windows are enforced including exact closing boundary", () => {
  const closedEvents = [
    null,
    { ...base, status: "draft" },
    { ...base, registration_enabled: false },
    { ...base, starts_at: new Date(now).toISOString() },
    { ...base, registration_opens_at: new Date(now + 1).toISOString() },
    { ...base, registration_closes_at: new Date(now).toISOString() },
  ];

  for (const event of closedEvents) {
    assert.equal(registrationOpen(event, now), false);
    assert.equal(validateEventRegistration(new FormData(), event, now).errors.form, "closed");
  }

  assert.equal(registrationOpen({ ...base, registration_opens_at: new Date(now).toISOString() }, now), true);
});

test("a full event stays open for the waiting list", () => {
  const capped = { ...base, max_registrations: 64 };
  assert.equal(registrationFull(base), false);
  assert.equal(registrationFull({ ...capped, registration_count: 63 }), false);
  assert.equal(registrationFull({ ...capped, registration_count: 64 }), true);
  assert.equal(registrationOpen({ ...capped, registration_count: 64 }, now), true);
});

test("Casablanca conversion honors winter offset and Ramadan time", () => {
  assert.equal(casablancaDateTime("2026-10-24T18:00"), "2026-10-24T17:00:00.000Z");
  assert.equal(casablancaDateTime("2026-03-01T18:00"), "2026-03-01T18:00:00.000Z");
  assert.equal(dateTimeInput("2026-10-24T17:00:00Z"), "2026-10-24T18:00");
  assert.throws(() => casablancaDateTime("invalid"));
  assert.throws(() => casablancaDateTime("2026-02-31T12:00"));
});

test("staff event validation rejects invalid formats and inconsistent registration settings", () => {
  const event = {
    slug: "valid-event", title_fr: "Tournoi", title_en: "", description_fr: "", description_en: "",
    game: "valorant", location: "ESISA", status: "draft", starts_at: "2026-10-24T17:00:00Z",
    entry_type: "team", player_count: 2, substitute_count: 0,
  };
  assert.deepEqual(validateResource("events", event), {});
  assert.equal(validateResource("events", { ...event, slug: "Bad slug" }).slug, "invalid");
  assert.equal(validateResource("events", { ...event, entry_type: "individual" }).player_count, "invalid");
  assert.deepEqual(validateResource("events", { ...event, max_registrations: null }), {});
  assert.deepEqual(validateResource("events", { ...event, max_registrations: 64 }), {});
  assert.equal(validateResource("events", { ...event, max_registrations: 1 }).max_registrations, "invalid");
  assert.equal(validateResource("events", { ...event, registration_closes_at: "2026-11-01T00:00:00Z" }).registration_closes_at, "invalid");
});
