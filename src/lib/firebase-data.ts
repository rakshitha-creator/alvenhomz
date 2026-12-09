import {
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  deleteDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from "firebase/firestore";
import type { BlogPost, Lead, PageBanner, Project, RentalProperty, ResaleProperty } from "./types";
import { getFirebaseDb, isFirebaseConfigured } from "./firebase";
import { splitVisible, VISIBILITY_DOC } from "./live-merge";

export type ListingCollection = "projects" | "resaleProperties" | "rentalProperties";

const COLLECTIONS = {
  projects: "projects",
  resaleProperties: "resaleProperties",
  rentalProperties: "rentalProperties",
  blogs: "blogs",
  leads: "leads",
  banners: "banners",
} as const;

/** Firestore rejects `undefined` anywhere (including nested). Strip deeply. */
function sanitizeForFirestore(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (Array.isArray(value)) {
    return value
      .map((item) => sanitizeForFirestore(item))
      .filter((item) => item !== undefined);
  }
  if (typeof value === "object") {
    // Keep Firestore sentinels (deleteField, serverTimestamp, etc.)
    const proto = Object.getPrototypeOf(value);
    if (proto && proto !== Object.prototype) return value;
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      const next = sanitizeForFirestore(child);
      if (next !== undefined) out[key] = next;
    }
    return out;
  }
  return value;
}

function stripUndefined<T extends Record<string, unknown>>(obj: T): T {
  return sanitizeForFirestore(obj) as T;
}

function isBlank(value: unknown) {
  return value === undefined || value === null || value === "";
}

/** merge:true keeps omitted keys — use deleteField so cleared media/options disappear on the site. */
function clearBlankFields(payload: Record<string, unknown>, source: Record<string, unknown>, keys: string[]) {
  for (const key of keys) {
    if (isBlank(source[key])) payload[key] = deleteField();
  }
}

const LISTING_CLEAR_KEYS = [
  "brochureUrl",
  "videoUrl",
  "videoStoragePath",
  "priceTo",
  "series",
  "reraNumber",
  "towers",
  "coverImage",
  // Saving a listing again (e.g. re-adding a deleted slug) clears these markers.
  "removed",
  "renamedTo",
];

function fromDoc<T>(id: string, data: Record<string, unknown> | undefined): T | null {
  if (!data) return null;
  const { createdAt: _c, updatedAt, ...rest } = data;
  // Admin saves write an ISO-string updatedAt; the original bulk seed wrote a Firestore Timestamp.
  const edited = typeof updatedAt === "string";
  return { slug: id, ...rest, editedInAdmin: edited, ...(edited ? { liveUpdatedAt: updatedAt } : {}) } as T;
}

export async function listPublishedProjects(): Promise<Project[]> {
  if (!isFirebaseConfigured()) return [];
  const q = query(collection(getFirebaseDb(), COLLECTIONS.projects), where("published", "==", true));
  const snap = await getDocs(q);
  return splitVisible(snap.docs.map((d) => fromDoc<Project>(d.id, d.data())).filter(Boolean) as Project[]).items;
}

export async function listPublishedResale(): Promise<ResaleProperty[]> {
  if (!isFirebaseConfigured()) return [];
  const q = query(collection(getFirebaseDb(), COLLECTIONS.resaleProperties), where("published", "==", true));
  const snap = await getDocs(q);
  return splitVisible(snap.docs.map((d) => fromDoc<ResaleProperty>(d.id, d.data())).filter(Boolean) as ResaleProperty[]).items;
}

export async function listPublishedRentals(): Promise<RentalProperty[]> {
  if (!isFirebaseConfigured()) return [];
  const q = query(collection(getFirebaseDb(), COLLECTIONS.rentalProperties), where("published", "==", true));
  const snap = await getDocs(q);
  return splitVisible(snap.docs.map((d) => fromDoc<RentalProperty>(d.id, d.data())).filter(Boolean) as RentalProperty[]).items;
}

export async function listPublishedBlogs(): Promise<BlogPost[]> {
  if (!isFirebaseConfigured()) return [];
  const q = query(
    collection(getFirebaseDb(), COLLECTIONS.blogs),
    where("published", "==", true),
    orderBy("publishedAt", "desc"),
  );
  try {
    const snap = await getDocs(q);
    return snap.docs.map((d) => fromDoc<BlogPost>(d.id, d.data())).filter(Boolean) as BlogPost[];
  } catch {
    // Fallback if composite index is missing
    const snap = await getDocs(query(collection(getFirebaseDb(), COLLECTIONS.blogs), where("published", "==", true)));
    return (snap.docs.map((d) => fromDoc<BlogPost>(d.id, d.data())).filter(Boolean) as BlogPost[]).sort((a, b) =>
      b.publishedAt.localeCompare(a.publishedAt),
    );
  }
}

export async function getProjectBySlug(slug: string): Promise<Project | null> {
  if (!isFirebaseConfigured()) return null;
  const snap = await getDoc(doc(getFirebaseDb(), COLLECTIONS.projects, slug));
  if (!snap.exists()) return null;
  const item = fromDoc<Project>(snap.id, snap.data());
  if (!item || item.published === false) return null;
  return item;
}

export async function getResaleBySlug(slug: string): Promise<ResaleProperty | null> {
  if (!isFirebaseConfigured()) return null;
  const snap = await getDoc(doc(getFirebaseDb(), COLLECTIONS.resaleProperties, slug));
  if (!snap.exists()) return null;
  const item = fromDoc<ResaleProperty>(snap.id, snap.data());
  if (!item || item.published === false) return null;
  return item;
}

export async function getRentalBySlug(slug: string): Promise<RentalProperty | null> {
  if (!isFirebaseConfigured()) return null;
  const snap = await getDoc(doc(getFirebaseDb(), COLLECTIONS.rentalProperties, slug));
  if (!snap.exists()) return null;
  const item = fromDoc<RentalProperty>(snap.id, snap.data());
  if (!item || item.published === false) return null;
  return item;
}

export async function getBlogBySlug(slug: string): Promise<BlogPost | null> {
  if (!isFirebaseConfigured()) return null;
  const snap = await getDoc(doc(getFirebaseDb(), COLLECTIONS.blogs, slug));
  if (!snap.exists()) return null;
  const item = fromDoc<BlogPost>(snap.id, snap.data());
  if (!item || item.published === false) return null;
  return item;
}

/** Admin: all docs including unpublished. */
export async function listAllAdmin<T>(col: ListingCollection | "blogs"): Promise<T[]> {
  if (!isFirebaseConfigured()) return [];
  const snap = await getDocs(collection(getFirebaseDb(), col));
  return snap.docs.map((d) => fromDoc<T>(d.id, d.data())).filter(Boolean) as T[];
}

export async function getAdminDoc<T>(col: ListingCollection | "blogs", slug: string): Promise<T | null> {
  if (!isFirebaseConfigured()) return null;
  const snap = await getDoc(doc(getFirebaseDb(), col, slug));
  if (!snap.exists()) return null;
  return fromDoc<T>(snap.id, snap.data());
}

export async function saveListingDoc(col: ListingCollection | "blogs", slug: string, data: Record<string, unknown>) {
  const now = new Date().toISOString();
  const existing = await getDoc(doc(getFirebaseDb(), col, slug));
  // editedInAdmin / liveUpdatedAt are derived when reading; never store them.
  const { editedInAdmin: _e, liveUpdatedAt: _l, ...fields } = data;
  const normalized = {
    ...fields,
    slug,
    // Always persist gallery as a full array so removals replace the old list.
    images: Array.isArray(data.images) ? data.images : data.images === undefined ? undefined : [],
    updatedAt: now,
    createdAt: existing.exists() ? (existing.data()?.createdAt ?? now) : now,
  };
  const payload = stripUndefined(normalized) as Record<string, unknown>;
  clearBlankFields(payload, normalized, LISTING_CLEAR_KEYS);

  // Empty gallery must clear previous images on merge writes.
  if (Array.isArray(normalized.images) && normalized.images.length === 0) {
    payload.images = [];
  }

  await setDoc(doc(getFirebaseDb(), col, slug), payload, { merge: true });
  if (col !== "blogs") await markDraft(col, slug, payload.published === false);
}

export type ImportPlan = { create: string[]; refresh: string[]; keep: string[]; hide: string[] };

/**
 * Copies the website's built-in listings into Firestore without overwriting admin work (same rules as
 * scripts/sync-firestore.mjs): missing → created; only ever seeded (Timestamp updatedAt) → refreshed from the site data;
 * saved in the admin (ISO-string updatedAt) → kept, unless the site data was updated after that save (`contentUpdatedAt`),
 * in which case the site fields are merged in and admin-only fields (FAQs, testimonials…) stay; seed-only docs no longer
 * on the site → unpublished.
 * With `apply: false` it only returns the plan.
 */
export async function importSiteListings(
  col: ListingCollection,
  items: { slug: string; contentUpdatedAt?: string }[],
  apply: boolean,
): Promise<ImportPlan> {
  const db = getFirebaseDb();
  const snap = await getDocs(collection(db, col));
  const existing = new Map(snap.docs.map((d) => [d.id, d.data()]));
  const slugs = new Set(items.map((i) => i.slug));
  const plan: ImportPlan = { create: [], refresh: [], keep: [], hide: [] };

  for (const item of items) {
    const cur = existing.get(item.slug);
    const adminSaved = cur && typeof cur.updatedAt === "string";
    // Deleted in the admin, or moved to a new slug: leave it that way.
    if (cur?.removed || cur?.renamedTo) {
      plan.keep.push(item.slug);
      continue;
    }
    if (adminSaved && !(item.contentUpdatedAt && item.contentUpdatedAt > (cur.updatedAt as string))) {
      plan.keep.push(item.slug);
      continue;
    }
    (cur ? plan.refresh : plan.create).push(item.slug);
    if (apply && adminSaved) {
      // Site data is newer than the admin save: merge it in, keep admin-only fields, and stay "admin-saved".
      const data = sanitizeForFirestore(JSON.parse(JSON.stringify(item))) as Record<string, unknown>;
      await setDoc(doc(db, col, item.slug), { ...data, updatedAt: new Date().toISOString() }, { merge: true });
    } else if (apply) {
      const data = sanitizeForFirestore(JSON.parse(JSON.stringify(item))) as Record<string, unknown>;
      await setDoc(doc(db, col, item.slug), {
        ...data,
        published: (item as { published?: boolean }).published !== false,
        createdAt: cur?.createdAt ?? serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }
  for (const [id, data] of existing) {
    if (id.startsWith("_") || slugs.has(id) || typeof data.updatedAt === "string" || data.published === false) continue;
    plan.hide.push(id);
    if (apply) await updateDoc(doc(db, col, id), { published: false, updatedAt: serverTimestamp() });
  }
  return plan;
}

/** True when another listing already uses this slug (in the admin or in the website's built-in data). */
export async function isSlugTaken(col: ListingCollection, slug: string, builtInSlugs: string[], ownSlug?: string) {
  if (slug === ownSlug) return false;
  const snap = await getDoc(doc(getFirebaseDb(), col, slug));
  // A deleted listing's slug can be used again.
  if (snap.exists() && snap.data()?.removed) return false;
  if (builtInSlugs.includes(slug)) return true;
  return snap.exists();
}

/**
 * After a listing was saved under its new slug: remove the old copy. A built-in (website data) listing can't be
 * deleted, so its old slug keeps a published placeholder (`renamedTo`) that hides it and redirects visitors.
 */
export async function retireOldSlug(col: ListingCollection, oldSlug: string, newSlug: string, oldIsBuiltIn: boolean) {
  const db = getFirebaseDb();
  if (oldIsBuiltIn) {
    await setDoc(doc(db, col, oldSlug), { slug: oldSlug, renamedTo: newSlug, published: true, updatedAt: new Date().toISOString() });
  } else {
    await deleteDoc(doc(db, col, oldSlug));
  }
  await markDraft(col, oldSlug, false);
  // Earlier placeholders that pointed at the old slug now point at the new one.
  const older = await getDocs(query(collection(db, col), where("renamedTo", "==", oldSlug)));
  await Promise.all(older.docs.map((d) => updateDoc(d.ref, { renamedTo: newSlug })));
}

export async function deleteListingDoc(col: ListingCollection | "blogs", slug: string) {
  if (col === "blogs") {
    await deleteDoc(doc(getFirebaseDb(), col, slug));
    return;
  }
  // Listings: replace with a published "removed" placeholder. Deleting the document outright would bring back the
  // website's built-in copy, and pages built before the delete would keep showing it; the placeholder hides both.
  await setDoc(doc(getFirebaseDb(), col, slug), { slug, removed: true, published: true, updatedAt: new Date().toISOString() });
  await markDraft(col, slug, false);
}

type LiveCallback<T> = (items: T[], hidden: Set<string>) => void;

function listenListings<T>(col: ListingCollection, cb: LiveCallback<T>): Unsubscribe | null {
  if (!isFirebaseConfigured()) {
    cb([], new Set());
    return null;
  }
  const q = query(collection(getFirebaseDb(), col), where("published", "==", true));
  return onSnapshot(q, (snap) => {
    const { items, hidden } = splitVisible(snap.docs.map((d) => fromDoc<T>(d.id, d.data())).filter(Boolean) as T[]);
    cb(items, hidden);
  });
}

export function listenPublishedProjects(cb: LiveCallback<Project>): Unsubscribe | null {
  return listenListings("projects", cb);
}

export function listenPublishedResale(cb: LiveCallback<ResaleProperty>): Unsubscribe | null {
  return listenListings("resaleProperties", cb);
}

export function listenPublishedRentals(cb: LiveCallback<RentalProperty>): Unsubscribe | null {
  return listenListings("rentalProperties", cb);
}

/** Slugs saved as Draft in the admin (public list), so a page built earlier can hide itself. */
export async function getDraftSlugs(col: ListingCollection): Promise<string[]> {
  if (!isFirebaseConfigured()) return [];
  try {
    const snap = await getDoc(doc(getFirebaseDb(), col, VISIBILITY_DOC));
    const drafts = snap.exists() ? snap.data()?.drafts : [];
    return Array.isArray(drafts) ? drafts.filter((s): s is string => typeof s === "string") : [];
  } catch {
    return [];
  }
}

function draftsRef(col: ListingCollection) {
  return doc(getFirebaseDb(), col, VISIBILITY_DOC);
}

async function markDraft(col: ListingCollection, slug: string, isDraft: boolean) {
  await setDoc(
    draftsRef(col),
    { slug: VISIBILITY_DOC, published: true, updatedAt: new Date().toISOString(), drafts: isDraft ? arrayUnion(slug) : arrayRemove(slug) },
    { merge: true },
  );
}

/** Rebuilds the public draft list from the admin's own view of the collection (fixes drafts saved before it existed). */
export async function syncDraftList(col: ListingCollection, items: Record<string, unknown>[]) {
  const want = items
    .filter((i) => i.published === false && !i.removed && !i.renamedTo && !String(i.slug ?? "").startsWith("_"))
    .map((i) => String(i.slug))
    .sort();
  const current = (items.find((i) => i.slug === VISIBILITY_DOC)?.drafts as string[] | undefined) ?? [];
  if (JSON.stringify([...current].sort()) === JSON.stringify(want)) return;
  await setDoc(draftsRef(col), { slug: VISIBILITY_DOC, published: true, updatedAt: new Date().toISOString(), drafts: want });
}

export async function createLead(lead: Omit<Lead, "id">) {
  if (!isFirebaseConfigured()) return null;
  const payload = stripUndefined({
    ...lead,
    status: lead.status ?? "new",
    createdAt: lead.createdAt ?? new Date().toISOString(),
  } as Record<string, unknown>);
  const ref = await addDoc(collection(getFirebaseDb(), COLLECTIONS.leads), payload);
  return ref.id;
}

export async function listLeadsAdmin(): Promise<Lead[]> {
  if (!isFirebaseConfigured()) return [];
  try {
    const q = query(collection(getFirebaseDb(), COLLECTIONS.leads), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Lead, "id">) }));
  } catch {
    const snap = await getDocs(collection(getFirebaseDb(), COLLECTIONS.leads));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Lead, "id">) }))
      .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
  }
}

export async function updateLeadStatus(id: string, status: Lead["status"]) {
  await setDoc(doc(getFirebaseDb(), COLLECTIONS.leads, id), { status, updatedAt: new Date().toISOString() }, { merge: true });
}

export async function getBanner(id: PageBanner["id"]): Promise<PageBanner | null> {
  if (!isFirebaseConfigured()) return null;
  const snap = await getDoc(doc(getFirebaseDb(), COLLECTIONS.banners, id));
  if (!snap.exists()) return null;
  return { id, ...(snap.data() as Omit<PageBanner, "id">) };
}

export async function listBannersAdmin(): Promise<PageBanner[]> {
  if (!isFirebaseConfigured()) return [];
  const snap = await getDocs(collection(getFirebaseDb(), COLLECTIONS.banners));
  return snap.docs.map((d) => ({ id: d.id as PageBanner["id"], ...(d.data() as Omit<PageBanner, "id">) }));
}

export async function saveBanner(banner: PageBanner) {
  const now = new Date().toISOString();
  const source = {
    mediaType: banner.mediaType,
    mediaUrl: banner.mediaUrl || "",
    mediaStoragePath: banner.mediaStoragePath || "",
    updatedAt: now,
  };
  const payload = stripUndefined(source) as Record<string, unknown>;
  clearBlankFields(payload, source, ["mediaUrl", "mediaStoragePath"]);
  // Full replace so removed banner media cannot linger via merge.
  await setDoc(doc(getFirebaseDb(), COLLECTIONS.banners, banner.id), payload);
}

export async function clearBanner(id: PageBanner["id"]) {
  await deleteDoc(doc(getFirebaseDb(), COLLECTIONS.banners, id));
}
