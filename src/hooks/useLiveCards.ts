"use client";

import { useEffect, useState } from "react";
import { projectCard, projects, rentalCard, rentalProperties, resaleCard, resaleProperties, type ListingCardData } from "@/lib/data";
import { mergeLive } from "@/lib/live-merge";
import { isFirebaseConfigured } from "@/lib/firebase";
import type { Project, RentalProperty, ResaleProperty } from "@/lib/types";

export type LiveKind = "project" | "resale" | "rental";

/**
 * Listing cards as the admin has them right now. Starts from the cards baked in at build time, then follows the
 * admin (Firebase) live: edits replace their card, new listings are added, and drafts, deleted listings and old
 * slugs disappear — without waiting for a new deploy.
 */
export function useLiveCards(kind: LiveKind, items: ListingCardData[]) {
  const [cards, setCards] = useState<ListingCardData[]>(items);

  useEffect(() => {
    setCards(items);
    if (!isFirebaseConfigured()) return;
    let unsub: (() => void) | null = null;
    let cancelled = false;
    (async () => {
      const data = await import("@/lib/firebase-data");
      if (cancelled) return;
      const pick = <T extends Project | ResaleProperty | RentalProperty>(l: T[], built: T[]) =>
        l.map((x) => mergeLive(built.find((b) => b.slug === x.slug), x)).filter((x): x is T => !!x);
      const apply = (live: ListingCardData[], hidden: Set<string>) => setCards(mergeBySlug(items, live, hidden));
      unsub =
        kind === "project"
          ? data.listenPublishedProjects((l, hidden) => apply(pick(l, projects).map(projectCard), hidden))
          : kind === "resale"
            ? data.listenPublishedResale((l, hidden) => apply(pick(l, resaleProperties).map(resaleCard), hidden))
            : data.listenPublishedRentals((l, hidden) => apply(pick(l, rentalProperties).map(rentalCard), hidden));
    })().catch(() => {});
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [kind, items]);

  return cards;
}

function mergeBySlug(base: ListingCardData[], live: ListingCardData[], hidden: Set<string>) {
  const bySlug = new Map(live.map((c) => [c.slug, c]));
  const merged = base.filter((c) => !hidden.has(c.slug)).map((c) => bySlug.get(c.slug) ?? c);
  const extra = live.filter((c) => !base.some((b) => b.slug === c.slug));
  return [...extra, ...merged];
}
