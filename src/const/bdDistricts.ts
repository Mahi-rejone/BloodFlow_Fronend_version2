// The 64 districts of Bangladesh, grouped by division. Keep in sync with
// the backend list (src/app/modules/emergency/districts.ts).

export const DISTRICTS_BY_DIVISION: Record<string, string[]> = {
  Barishal: ["Barguna", "Barishal", "Bhola", "Jhalokati", "Patuakhali", "Pirojpur"],
  Chattogram: ["Bandarban", "Brahmanbaria", "Chandpur", "Chattogram", "Cox's Bazar", "Cumilla", "Feni", "Khagrachhari", "Lakshmipur", "Noakhali", "Rangamati"],
  Dhaka: ["Dhaka", "Faridpur", "Gazipur", "Gopalganj", "Kishoreganj", "Madaripur", "Manikganj", "Munshiganj", "Narayanganj", "Narsingdi", "Rajbari", "Shariatpur", "Tangail"],
  Khulna: ["Bagerhat", "Chuadanga", "Jashore", "Jhenaidah", "Khulna", "Kushtia", "Magura", "Meherpur", "Narail", "Satkhira"],
  Mymensingh: ["Jamalpur", "Mymensingh", "Netrokona", "Sherpur"],
  Rajshahi: ["Bogura", "Chapainawabganj", "Joypurhat", "Naogaon", "Natore", "Pabna", "Rajshahi", "Sirajganj"],
  Rangpur: ["Dinajpur", "Gaibandha", "Kurigram", "Lalmonirhat", "Nilphamari", "Panchagarh", "Rangpur", "Thakurgaon"],
  Sylhet: ["Habiganj", "Moulvibazar", "Sunamganj", "Sylhet"],
};

// Common alternative spellings -> the name used in the list above.
const ALIASES: Record<string, string> = {
  chittagong: "Chattogram",
  chittagram: "Chattogram",
  comilla: "Cumilla",
  barisal: "Barishal",
  jessore: "Jashore",
  bogra: "Bogura",
  "coxs bazar": "Cox's Bazar",
  "cox bazar": "Cox's Bazar",
  coxsbazar: "Cox's Bazar",
  narshingdi: "Narsingdi",
  narsinghdi: "Narsingdi",
  netrakona: "Netrokona",
  jhalakathi: "Jhalokati",
  jhalakati: "Jhalokati",
  jhalokathi: "Jhalokati",
  "chapai nawabganj": "Chapainawabganj",
  "chapai-nawabganj": "Chapainawabganj",
  nawabganj: "Chapainawabganj",
  maulvibazar: "Moulvibazar",
  maulavibazar: "Moulvibazar",
  hobiganj: "Habiganj",
  kishorganj: "Kishoreganj",
  laxmipur: "Lakshmipur",
  panchagar: "Panchagarh",
  sirajgonj: "Sirajganj",
  serajganj: "Sirajganj",
  khagrachari: "Khagrachhari",
  jhenidah: "Jhenaidah",
  gaibanda: "Gaibandha",
  nilphamary: "Nilphamari",
  thakurgoan: "Thakurgaon",
  munshigonj: "Munshiganj",
  narayangonj: "Narayanganj",
  gopalgonj: "Gopalganj",
  jaipurhat: "Joypurhat",
  noagaon: "Naogaon",
  mymensing: "Mymensingh",
  bagherhat: "Bagerhat",
  shatkhira: "Satkhira",
  perojpur: "Pirojpur",
  sunamgonj: "Sunamganj",
};

export const ALL_DISTRICTS = Object.values(DISTRICTS_BY_DIVISION).flat();

const clean = (v: string) =>
  v
    .replace(/[\u2018\u2019]/g, "'")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/\s*(district|zila|zilla)\s*$/i, "");

const BY_KEY = new Map(ALL_DISTRICTS.map((d) => [clean(d), d]));

/** "Chittagong District" -> "Chattogram". Undefined if it is not a known district. */
export const matchDistrict = (text?: string | null): string | undefined => {
  if (!text) return undefined;
  const key = clean(text);
  return BY_KEY.get(key) ?? (ALIASES[key] ? ALIASES[key] : undefined);
};

/** "Dhaka" -> "Dhaka Division" */
export const divisionOf = (district?: string | null): string | undefined => {
  if (!district) return undefined;
  for (const [division, list] of Object.entries(DISTRICTS_BY_DIVISION)) {
    if (list.includes(district)) return `${division} Division`;
  }
  return undefined;
};

// Options grouped by division for antd's Select.
export const DISTRICT_OPTIONS = Object.entries(DISTRICTS_BY_DIVISION).map(
  ([division, list]) => ({
    label: `${division} Division`,
    options: list.map((d) => ({ value: d, label: d })),
  }),
);
