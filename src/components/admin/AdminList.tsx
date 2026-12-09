"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { DownloadCloud, Pencil, Plus } from "lucide-react";
import { importSiteListings, listAllAdmin, syncDraftList, type ListingCollection } from "@/lib/firebase-data";
import { AdminPageHeader } from "./form";

type Row = { slug: string; title: string; published?: boolean; subtitle?: string; siteOnly?: boolean };

export default function AdminList({
  collection,
  title,
  description,
  newHref,
  editHref,
  mapRow,
  siteItems,
}: {
  collection: ListingCollection | "blogs";
  title: string;
  description: string;
  newHref: string;
  editHref: (slug: string) => string;
  mapRow: (item: Record<string, unknown>) => Row;
  /** The website's built-in listings; when set, shows an "Import website listings" button. */
  siteItems?: { slug: string; contentUpdatedAt?: string }[];
}) {
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState("");

  const [reload, setReload] = useState(0);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    listAllAdmin<Record<string, unknown>>(collection)
      .then((items) => {
        if (cancelled) return;
        // Keep the website's list of drafts in step with the admin (fixes drafts saved before that list existed).
        if (collection !== "blogs") syncDraftList(collection, items).catch(() => {});
        const inAdmin = new Set(items.map((i) => String(i.slug)));
        // Website listings not in the admin yet — open one and Save to add it (its photos and content are pre-filled).
        const siteOnly = (siteItems ?? []).filter((i) => !inAdmin.has(i.slug)).map((i) => ({ ...mapRow(i as unknown as Record<string, unknown>), siteOnly: true }));
        setRows([...items.filter((i) => !i.renamedTo && !i.removed && !String(i.slug ?? "").startsWith("_")).map(mapRow), ...siteOnly].sort((a, b) => a.title.localeCompare(b.title)));
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load");
      });
    return () => {
      cancelled = true;
    };
  }, [collection, mapRow, reload, siteItems]);

  const runImport = useCallback(async () => {
    if (collection === "blogs" || !siteItems) return;
    setImporting(true);
    setError("");
    setNotice("");
    try {
      const plan = await importSiteListings(collection, siteItems, false);
      const lines = [
        plan.create.length && `Add ${plan.create.length} listing(s) from the website:\n  ${plan.create.join("\n  ")}`,
        plan.refresh.length && `Update ${plan.refresh.length} untouched listing(s) to match the website.`,
        plan.hide.length && `Hide (unpublish, not delete) ${plan.hide.length} old sample(s):\n  ${plan.hide.join("\n  ")}`,
        plan.keep.length && `Keep ${plan.keep.length} listing(s) you edited here unchanged.`,
      ].filter(Boolean);
      if (!plan.create.length && !plan.refresh.length && !plan.hide.length) {
        setNotice("Everything is already in sync with the website.");
        return;
      }
      if (!window.confirm(`Import website listings?\n\n${lines.join("\n\n")}`)) return;
      await importSiteListings(collection, siteItems, true);
      setNotice(`Done: ${plan.create.length} added, ${plan.refresh.length} updated, ${plan.hide.length} hidden, ${plan.keep.length} kept.`);
      setReload((n) => n + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed");
    } finally {
      setImporting(false);
    }
  }, [collection, siteItems]);

  return (
    <div>
      <AdminPageHeader
        title={title}
        description={description}
        action={
          <div className="flex flex-wrap gap-2">
            {siteItems && (
              <button type="button" onClick={runImport} disabled={importing} className="btn-outline py-2 text-xs">
                <DownloadCloud className="h-3.5 w-3.5" /> {importing ? "Importing…" : "Import website listings"}
              </button>
            )}
            <Link href={newHref} className="btn-primary py-2 text-xs">
              <Plus className="h-3.5 w-3.5" /> Add new
            </Link>
          </div>
        }
      />
      {notice && <p className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}
      {error && <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {!rows && !error && <p className="text-sm text-muted">Loading…</p>}
      {rows && rows.length === 0 && (
        <div className="card p-8 text-center text-sm text-muted">
          No items yet.{" "}
          <Link href={newHref} className="font-semibold text-gold-600">
            Add the first one
          </Link>
          .
        </div>
      )}
      {rows && rows.length > 0 && (
        <div className="card overflow-hidden">
          <div className="hidden grid-cols-[1fr_120px_100px] gap-3 border-b border-line bg-ivory/80 px-5 py-3 text-xs font-semibold tracking-wide text-muted uppercase sm:grid">
            <span>Item</span>
            <span>Status</span>
            <span className="text-right">Action</span>
          </div>
          <ul className="divide-y divide-line">
            {rows.map((row) => (
              <li key={row.slug} className="grid items-center gap-3 px-4 py-3.5 sm:grid-cols-[1fr_120px_100px] sm:px-5">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-navy-900">{row.title}</p>
                  <p className="truncate text-xs text-muted">{row.subtitle || row.slug}</p>
                </div>
                <span
                  className={`w-fit rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                    row.siteOnly ? "bg-amber-50 text-amber-800" : row.published !== false ? "bg-emerald-50 text-emerald-800" : "bg-sand text-muted"
                  }`}
                  title={row.siteOnly ? "Shown on the website but not saved in the admin yet. Open it and click Save." : undefined}
                >
                  {row.siteOnly ? "Website only" : row.published !== false ? "Published" : "Draft"}
                </span>
                <div className="sm:text-right">
                  <Link href={editHref(row.slug)} className="btn-outline inline-flex py-2 text-xs">
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
