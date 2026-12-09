"use client";

import ListingExplorer from "@/components/ListingExplorer";
import type { ListingCardData } from "@/lib/data";
import { useLiveCards, type LiveKind } from "@/hooks/useLiveCards";

/**
 * The listing grid, starting from the site data in the build and then updated live from the admin (Firebase).
 * `items` come from the build (admin data baked in), so the grid is in the static HTML; live updates follow.
 */
export default function LiveListingExplorer({
  kind,
  items,
  suggestions,
  emptyMessage,
}: {
  kind: LiveKind;
  items: ListingCardData[];
  suggestions: string[];
  emptyMessage?: string;
}) {
  const cards = useLiveCards(kind, items);
  return <ListingExplorer kind={kind} items={cards} suggestions={suggestions} emptyMessage={emptyMessage} />;
}
