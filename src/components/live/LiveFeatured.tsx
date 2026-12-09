"use client";

import ListingCard from "@/components/ListingCard";
import MobileSlider from "@/components/MobileSlider";
import type { ListingCardData } from "@/lib/data";
import { useLiveCards, type LiveKind } from "@/hooks/useLiveCards";

/** Home page "Featured" row: the listings ticked "Featured" in the admin, kept live like the list pages. */
export default function LiveFeatured({ kind, items, label, count = 3 }: { kind: LiveKind; items: ListingCardData[]; label: string; count?: number }) {
  const featured = useLiveCards(kind, items)
    .filter((x) => x.featured)
    .slice(0, count);
  return (
    <MobileSlider label={label}>
      {featured.map((p, i) => (
        <li key={p.slug} className="w-[85%] shrink-0 snap-start sm:w-[60%] md:w-auto">
          <ListingCard item={p} priority={kind === "project" && i === 0} />
        </li>
      ))}
    </MobileSlider>
  );
}
