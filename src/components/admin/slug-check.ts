import { isSlugTaken, retireOldSlug, type ListingCollection } from "@/lib/firebase-data";
import { slugify } from "@/lib/slug";

/**
 * Checks the slug before saving: valid, not used by another listing, and (when it changed on an existing
 * listing) confirmed. Returns the slug to save under, or an error to show.
 */
export async function checkSlug(
  col: ListingCollection,
  raw: string,
  fallback: string,
  originalSlug: string | undefined,
  builtInSlugs: string[],
): Promise<{ slug: string; error?: string; renamed: boolean }> {
  const slug = slugify(raw || fallback);
  const renamed = !!originalSlug && slug !== originalSlug;
  if (!slug || slug === "_") return { slug, renamed, error: "Enter a valid slug (letters, numbers and dashes)." };
  if (await isSlugTaken(col, slug, builtInSlugs, originalSlug)) {
    return { slug, renamed, error: `The slug “${slug}” is already used by another listing. Please choose a different one.` };
  }
  if (renamed && !window.confirm(`Change this listing's page address from “${originalSlug}” to “${slug}”?\n\nOld links will redirect to the new address.`)) {
    return { slug, renamed, error: "Slug change cancelled — nothing was saved." };
  }
  return { slug, renamed };
}

/** After saving under a new slug, retire the old one. */
export async function finishSlugChange(col: ListingCollection, originalSlug: string, slug: string, builtInSlugs: string[]) {
  await retireOldSlug(col, originalSlug, slug, builtInSlugs.includes(originalSlug));
}
