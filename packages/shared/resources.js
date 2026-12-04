export const gameKeys = ["valorant", "minecraft", "league", "fc"];

export const resources = {
  events: {
    table: "events",
    fields: [
      ["slug", "slug", true],
      ["game", "select", false, gameKeys],
      ["title_fr", "text", true],
      ["title_en", "text"],
      ["description_fr", "textarea"],
      ["description_en", "textarea"],
      ["rules_fr", "textarea"],
      ["rules_en", "textarea"],
      ["prizes", "textarea"],
      ["starts_at", "datetime-local", true],
      ["second_day_at", "datetime-local"],
      ["location", "text", true],
      ["status", "select", true, ["draft", "published", "archived"]],
      ["registration_enabled", "checkbox"],
      ["allow_any_email", "checkbox"],
      ["registration_opens_at", "datetime-local"],
      ["registration_closes_at", "datetime-local"],
      ["payment_deadline", "datetime-local"],
      ["entry_type", "select", true, ["individual", "team"]],
      ["player_count", "number", true],
      ["substitute_count", "number", true],
      ["max_registrations", "number"],
      ["entry_fee", "number"],
      ["show_standings", "checkbox"],
    ],
    defaults: { status: "draft", show_standings: true, entry_type: "individual", player_count: 1, substitute_count: 0, location: "ESISA, Fès" },
    // Admin form sections, in order; the last one is collapsed.
    groups: [
      ["groupGeneral", ["title_fr", "game", "status", "slug"]],
      ["groupWhen", ["starts_at", "second_day_at", "location"]],
      ["groupRegistration", ["registration_enabled", "allow_any_email", "entry_fee", "max_registrations", "registration_opens_at", "registration_closes_at", "payment_deadline"]],
      ["groupFormat", ["entry_type", "player_count", "substitute_count", "show_standings"]],
      ["groupTexts", ["description_fr", "rules_fr", "prizes"]],
      ["groupEnglish", ["title_en", "description_en", "rules_en"]],
    ],
  },
  members: {
    table: "members",
    fields: [
      ["name", "text", true],
      ["role_fr", "text", true],
      ["role_en", "text"],
      ["photo_offset_y", "select", true, ["-100", "-80", "0", "90"]],
      ["sort_order", "number", true],
      ["visible", "checkbox"],
    ],
    defaults: { photo_offset_y: 0, sort_order: 0, visible: true },
    image: true,
  },
  gallery: {
    table: "gallery_media",
    fields: [
      ["game", "select", false, gameKeys],
      ["event_id", "event"],
      ["caption_fr", "text", true],
      ["caption_en", "text"],
      ["kind", "select", true, ["photo", "promotion"]],
      ["sort_order", "number", true],
      ["visible", "checkbox"],
    ],
    defaults: { kind: "photo", sort_order: 0, visible: false },
    image: true,
  },
  // Question lists are defined in migrations; staff edit the wording around them and open or close the form.
  forms: {
    table: "forms",
    fields: [
      ["title_fr", "text", true],
      ["title_en", "text"],
      ["description_fr", "textarea"],
      ["description_en", "textarea"],
      ["success_fr", "textarea", true],
      ["success_en", "textarea"],
      ["status", "select", true, ["draft", "published", "archived"]],
      ["closes_at", "datetime-local"],
    ],
    defaults: { status: "draft" },
    noCreate: true,
  },
};

export const submissions = {
  contacts: { table: "contact_messages", statuses: ["new", "in-progress", "resolved"] },
  registrations: {
    table: "event_registrations",
    statuses: ["pending", "approved", "waitlisted", "rejected"],
    parent: { column: "event_id", table: "events", order: "starts_at" },
  },
  responses: {
    table: "form_responses",
    statuses: ["pending", "approved", "rejected"],
    searchField: "contact",
    parent: { column: "form_id", table: "forms", order: "created_at" },
  },
  legacy: { table: "team_registrations", statuses: ["pending", "approved", "rejected"], searchField: "captain_email" },
};

export function validateResource(resource, data) {
  const errors = {};
  const config = resources[resource];

  if (!config) {
    return { form: "invalid" };
  }

  for (const [name, type, required, options] of config.fields) {
    const value = data[name];

    if (required && (value === "" || value === null || value === undefined)) {
      errors[name] = "invalid";
    }

    if (type === "select" && value !== null && !options.includes(String(value))) {
      errors[name] = "invalid";
    }

    if (type === "number" && value !== null && value !== undefined &&
      (!Number.isInteger(value) || Math.abs(value) > 10000)) {
      errors[name] = "invalid";
    }

    if (typeof value === "string" && value.length > (type === "textarea" ? 10000 : 200)) {
      errors[name] = "invalid";
    }
  }

  if (resource === "events") {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(data.slug || "")) {
      errors.slug = "invalid";
    }

    if (!data.starts_at || !Number.isFinite(Date.parse(data.starts_at))) {
      errors.starts_at = "invalid";
    }

    if (data.player_count < 1 || data.player_count > 20 ||
      data.substitute_count < 0 || data.substitute_count > 5 ||
      (data.entry_type === "individual" && data.player_count !== 1)) {
      errors.player_count = "invalid";
    }

    if (data.entry_fee != null && data.entry_fee < 0) {
      errors.entry_fee = "invalid";
    }

    if (data.max_registrations != null && (data.max_registrations < 2 || data.max_registrations > 1024)) {
      errors.max_registrations = "invalid";
    }

    if (data.registration_opens_at && data.registration_closes_at &&
      Date.parse(data.registration_opens_at) >= Date.parse(data.registration_closes_at)) {
      errors.registration_closes_at = "invalid";
    }

    if (data.second_day_at && Date.parse(data.second_day_at) <= Date.parse(data.starts_at)) {
      errors.second_day_at = "invalid";
    }

    if (data.registration_closes_at && Date.parse(data.registration_closes_at) > Date.parse(data.starts_at)) {
      errors.registration_closes_at = "invalid";
    }
  }

  return errors;
}
