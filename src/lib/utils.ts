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

/**
 * Admin price inputs accept numbers or text ("Price on request", "1,20,00,000 onwards").
 * Returns the numeric value (used for sorting/filters) and the text to show, if any.
 */
export function parsePriceInput(raw: string): { value: number; text?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: 0 };
  const plain = trimmed.replace(/[₹,\s]/g, "");
  if (/^\d+(\.\d+)?$/.test(plain)) return { value: Number(plain) };
  // Pick up a number in the text so sorting/filters still work, honouring Cr / Lakh units.
  const m = trimmed.replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(cr|crore|crores|l|lac|lacs|lakh|lakhs)?\b/i);
  let value = m ? Number(m[1]) : 0;
  const unit = m?.[2]?.toLowerCase();
  if (unit?.startsWith("c")) value *= 1_00_00_000;
  else if (unit) value *= 1_00_000;
  return { value: Math.round(value), text: trimmed };
}

/** Value to show in an admin price input: the saved text if any, else the number. */
export function priceInputValue(value?: number, text?: string) {
  return text || (value ? String(value) : "");
}

/** Price to show on the site: admin-entered text wins over the formatted number. */
export function displayPrice(value?: number | null, text?: string) {
  return text?.trim() ? text.trim() : formatINR(value);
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
export function img(name: string, size: "lg" | "sm" = "lg") {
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
