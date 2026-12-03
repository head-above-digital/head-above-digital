// Time zones for businesses and booking pages: a short list of Canadian and US zones first, the
// province/state → zone default for a new receptionist, and validation. Pure; unit tested.

export const TIMEZONE_CHOICES: { tz: string; label: string }[] = [
  { tz: "America/Vancouver", label: "Pacific (Vancouver)" },
  { tz: "America/Edmonton", label: "Mountain (Edmonton, Calgary)" },
  { tz: "America/Regina", label: "Saskatchewan (Regina)" },
  { tz: "America/Winnipeg", label: "Central (Winnipeg)" },
  { tz: "America/Toronto", label: "Eastern (Toronto, Ottawa, Montreal)" },
  { tz: "America/Halifax", label: "Atlantic (Halifax)" },
  { tz: "America/St_Johns", label: "Newfoundland (St. John's)" },
  { tz: "America/Whitehorse", label: "Yukon (Whitehorse)" },
  { tz: "America/Los_Angeles", label: "US Pacific (Los Angeles, Seattle)" },
  { tz: "America/Denver", label: "US Mountain (Denver)" },
  { tz: "America/Phoenix", label: "Arizona (Phoenix)" },
  { tz: "America/Chicago", label: "US Central (Chicago, Dallas)" },
  { tz: "America/New_York", label: "US Eastern (New York, Miami)" },
  { tz: "America/Anchorage", label: "Alaska (Anchorage)" },
  { tz: "Pacific/Honolulu", label: "Hawaii (Honolulu)" },
];

const PROVINCE_TZ: Record<string, string> = {
  BC: "America/Vancouver", AB: "America/Edmonton", SK: "America/Regina", MB: "America/Winnipeg", ON: "America/Toronto",
  QC: "America/Toronto", NB: "America/Halifax", NS: "America/Halifax", PE: "America/Halifax", NL: "America/St_Johns",
  YT: "America/Whitehorse", NT: "America/Edmonton", NU: "America/Winnipeg",
  WA: "America/Los_Angeles", OR: "America/Los_Angeles", CA: "America/Los_Angeles", NV: "America/Los_Angeles",
  ID: "America/Denver", MT: "America/Denver", WY: "America/Denver", UT: "America/Denver", CO: "America/Denver", NM: "America/Denver",
  AZ: "America/Phoenix",
  ND: "America/Chicago", SD: "America/Chicago", NE: "America/Chicago", KS: "America/Chicago", OK: "America/Chicago", TX: "America/Chicago",
  MN: "America/Chicago", IA: "America/Chicago", MO: "America/Chicago", AR: "America/Chicago", LA: "America/Chicago", WI: "America/Chicago",
  IL: "America/Chicago", MS: "America/Chicago", AL: "America/Chicago", TN: "America/Chicago",
  AK: "America/Anchorage", HI: "Pacific/Honolulu",
};
const PROVINCE_NAMES: Record<string, string> = {
  "british columbia": "BC", alberta: "AB", saskatchewan: "SK", manitoba: "MB", ontario: "ON", quebec: "QC", "québec": "QC",
  "new brunswick": "NB", "nova scotia": "NS", "prince edward island": "PE", "newfoundland and labrador": "NL", newfoundland: "NL",
  yukon: "YT", "northwest territories": "NT", nunavut: "NU", washington: "WA", oregon: "OR", california: "CA", texas: "TX", "new york": "NY", florida: "FL",
};

/** Is this a time zone the runtime knows (e.g. "America/Vancouver")? */
export function isValidTimezone(tz: string | null | undefined): tz is string {
  if (!tz || !/^[A-Za-z_]+\/[A-Za-z_+\-/0-9]+$/.test(tz)) return false;
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * The zone for a province or state (code or name). Unknown regions get the fallback; Eastern US
 * states not listed above default to New York.
 */
export function timezoneForRegion(region: string | null | undefined, fallback = "America/Vancouver"): string {
  const raw = (region ?? "").trim();
  if (!raw) return fallback;
  const code = raw.length <= 3 ? raw.toUpperCase() : PROVINCE_NAMES[raw.toLowerCase()] ?? "";
  if (PROVINCE_TZ[code]) return PROVINCE_TZ[code]!;
  if (/^[A-Z]{2}$/.test(code)) return "America/New_York";
  return fallback;
}

/** "Pacific (Vancouver)", or the zone's city for zones not in the short list. */
export function timezoneLabel(tz: string): string {
  return TIMEZONE_CHOICES.find((c) => c.tz === tz)?.label ?? tz.replace(/^.*\//, "").replace(/_/g, " ");
}

/** The short list, plus the current zone if it isn't in it (so a select never drops it). */
export function timezoneOptions(current?: string | null): { tz: string; label: string }[] {
  return current && !TIMEZONE_CHOICES.some((c) => c.tz === current) && isValidTimezone(current) ? [{ tz: current, label: timezoneLabel(current) }, ...TIMEZONE_CHOICES] : TIMEZONE_CHOICES;
}
