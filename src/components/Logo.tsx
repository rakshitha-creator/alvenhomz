import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * The Alven Homz logo, as on alvenhomz.com: the light version (white "ALVEN") goes on dark backgrounds — the
 * transparent header over the hero and the footer — and the dark version on white, i.e. the solid header.
 * `tagline={false}` falls back to the older lockup without "CARE • TRUST • VALUE".
 */
export default function Logo({
  className,
  imgClassName,
  variant = "dark",
  tagline = true,
}: {
  className?: string;
  imgClassName?: string;
  variant?: "dark" | "light";
  tagline?: boolean;
}) {
  const file = tagline ? `/images/brand/alven-homz-logo-${variant}.webp` : `/images/brand/logo-${variant}-header.webp`;
  return (
    <Link href="/" aria-label="Alven Homz home" className={cn("inline-flex shrink-0 items-center", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={file}
        alt="Alven Homz – Care • Trust • Value"
        width={tagline ? 400 : 386}
        height={tagline ? 507 : 430}
        className={imgClassName ?? (tagline ? "h-[84px] w-auto" : "h-[64px] w-auto")}
      />
    </Link>
  );
}
