export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

/** Formats INR amounts the Indian way: ₹1.25 Cr, ₹85 L, ₹45,000 */
export function formatINR(value?: number | null, opts: { short?: boolean } = {}) {
  if (value === undefined || value === null || Number.isNaN(value) || value <= 0) return "Price on request";
  const short = opts.short ?? true;
  if (short && value >= 1_00_00_000) return `₹${trim(value / 1_00_00_000)} Cr`;
  if (short && value >= 1_00_000) return `₹${trim(value / 1_00_000)} L`;
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

function trim(n: number) {
  return n.toFixed(2).replace(/\.?0+$/, "");
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function belowHundred(n: number) {
  return n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ""}`;
}

function belowThousand(n: number) {
  const h = Math.floor(n / 100);
  const rest = n % 100;
  return [h ? `${ONES[h]} Hundred` : "", rest ? belowHundred(rest) : ""].filter(Boolean).join(" ");
}

/** 12000000 → "One Crore Twenty Lakh Rupees" (Indian numbering). Empty for 0. */
export function priceToWords(value?: number | null): string {
  let n = Math.round(Number(value) || 0);
  if (n <= 0) return "";
  const parts: string[] = [];
  const crore = Math.floor(n / 1_00_00_000);
  n %= 1_00_00_000;
  if (crore) parts.push(`${crore >= 1000 ? priceToWords(crore).replace(/ Rupees$/, "") : belowThousand(crore)} Crore`);
  const lakh = Math.floor(n / 1_00_000);
  n %= 1_00_000;
  if (lakh) parts.push(`${belowHundred(lakh)} Lakh`);
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (thousand) parts.push(`${belowHundred(thousand)} Thousand`);
  if (n) parts.push(belowThousand(n));
  return `${parts.join(" ")} Rupees`;
}

const WORD_VALUES: Record<string, number> = Object.fromEntries([
  ...ONES.map((w, i) => [w.toLowerCase(), i] as const).filter(([w]) => w),
  ...TENS.map((w, i) => [w.toLowerCase(), i * 10] as const).filter(([w]) => w),
  ["zero", 0],
  ["fourty", 40],
  ["ninty", 90],
]);
const SCALES: Record<string, number> = {
  hundred: 100,
  thousand: 1000, k: 1000,
  lakh: 1_00_000, lakhs: 1_00_000, lac: 1_00_000, lacs: 1_00_000, l: 1_00_000,
  crore: 1_00_00_000, crores: 1_00_00_000, cr: 1_00_00_000,
};

/** "one crore twenty lakh", "1.2 crore", "85 lakhs", "45 thousand" → number. Null if it can't be read. */
export function wordsToPrice(text: string): number | null {
  const tokens = text
    .toLowerCase()
    .replace(/₹|rs\.?|rupees?|inr|only|\band\b|,/g, " ")
    .replace(/(\d)([a-z])/g, "$1 $2")
    .replace(/-/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  if (!tokens.length) return null;
  let total = 0;
  let current = 0;
  let read = false;
  for (const t of tokens) {
    if (/^\d+(\.\d+)?$/.test(t)) current += Number(t);
    else if (t in WORD_VALUES) current += WORD_VALUES[t];
    else if (t === "hundred") current = (current || 1) * 100;
    else if (t in SCALES) {
      const scale = SCALES[t];
      if (scale === 1_00_00_000) {
        total = (total + (current || 1)) * scale;
      } else {
        total += (current || 1) * scale;
      }
      current = 0;
    } else return null;
    read = true;
  }
  return read ? Math.round(total + current) : null;
}

export function formatPriceRange(min?: number, max?: number) {
  if (!min && !max) return "Price on request";
  if (min && max && max > min) return `${formatINR(min)} – ${formatINR(max)}`;
  return formatINR(min || max);
}

export function formatArea(value?: number | null, unit = "sq.ft") {
  if (!value) return "—";
  return `${Math.round(value).toLocaleString("en-IN")} ${unit}`;
}

export function formatDate(value?: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString("en-IN", opts);
}

export function titleCase(input?: string) {
  if (!input) return "";
  return input.replace(/[-_]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function bhkLabel(bhk?: number) {
  if (!bhk) return "";
  return `${bhk} BHK`;
}

/** Path to a photo in /public/images. "sm" is the 720px card/thumbnail variant. */
export function img(name?: string | null, size: "lg" | "sm" = "lg") {
  // Listings saved from the admin can have a missing image (no photos, floor plan without a picture) — fall back instead of crashing the build.
  if (typeof name !== "string" || !name.trim()) name = "villa-night";
  // Local photos under /images have an 800px "-sm" copy for cards and thumbnails (logos and watermarks excepted).
  if (size === "sm" && /^\/images\/.+\.webp$/.test(name) && !/-sm\.webp$|\/logo|watermark/.test(name)) return name.replace(/\.webp$/, "-sm.webp");
  if (name.startsWith("/") || name.startsWith("http")) return name;
  return `/images/${name}${size === "sm" ? "-sm" : ""}.webp`;
}

/** "Anitha & Ramesh Gowda" → "AR" */
export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}
