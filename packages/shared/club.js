export const socials = {
  instagram: "https://www.instagram.com/esisa.gaming.club/",
  discord: "https://discord.gg/U2pkqEQQ5f",
  twitch: "https://www.twitch.tv/esisa_gaming_club",
};

// Fès schools offered in the registration form (plus ESISA and "other school").
// tag: short label shown next to the player in public brackets.
export const schools = [
  { key: "fst", name: "USMBA · FST Fès", tag: "FST" },
  { key: "fsdm", name: "USMBA · Faculté des Sciences Dhar El Mahraz", tag: "FSDM" },
  { key: "ensa", name: "USMBA · ENSA Fès", tag: "ENSA" },
  { key: "est", name: "USMBA · EST Fès", tag: "EST" },
  { key: "encg", name: "USMBA · ENCG Fès", tag: "ENCG" },
  { key: "fsjes", name: "USMBA · FSJES Fès", tag: "FSJES" },
  { key: "fmpf", name: "USMBA · Faculté de Médecine et de Pharmacie", tag: "FMPF" },
  { key: "usmba", name: "USMBA · autre faculté", tag: "USMBA" },
  { key: "uemf", name: "Université Euromed de Fès (UEMF)", tag: "UEMF" },
  { key: "upf", name: "Université Privée de Fès (UPF)", tag: "UPF" },
  { key: "hem", name: "HEM Fès", tag: "HEM" },
  { key: "isga", name: "ISGA Fès", tag: "ISGA" },
  { key: "uaq", name: "Université Al Quaraouiyine", tag: "UAQ" },
];

// No tag for ESISA (the home school); a school typed in "other" is tagged with its first word.
export function schoolTag(school) {
  if (!school || school === "ESISA") {
    return null;
  }

  const known = schools.find((item) => item.name === school);
  return known ? known.tag : school.trim().split(/\s+/)[0].toUpperCase().slice(0, 6);
}

// Committee members who collect entry fees from players outside ESISA.
export const paymentContacts = [
  { name: "OUEDGHIRI Abdelaziz", phone: "+212644950566", display: "+212 644 950 566" },
  { name: "BASSIM Rayan", phone: "+212690044421", display: "+212 690 044 421" },
];
