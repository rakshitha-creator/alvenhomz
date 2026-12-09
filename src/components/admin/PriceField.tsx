"use client";

import { useEffect, useRef, useState } from "react";
import { formatINR, priceToWords, wordsToPrice } from "@/lib/utils";
import { Field, FormInput } from "./form";

/**
 * Price in figures and in words, kept in sync both ways. 0 (or blank) means the site shows "Price on request".
 * Typing "one crore twenty lakh" in the words box (words only) fills in the figure.
 */
export default function PriceField({
  label,
  value,
  onChange,
  short = true,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  /** Show the site preview as ₹1.2 Cr (true) or ₹45,000 (false, e.g. monthly rent). */
  short?: boolean;
}) {
  const [words, setWords] = useState(priceToWords(value));
  const [unreadable, setUnreadable] = useState(false);
  const typingWords = useRef(false);

  // When the figure changes (typed in the number box or loaded), rewrite the words — unless the words box is being typed in.
  useEffect(() => {
    if (!typingWords.current) {
      setWords(priceToWords(value));
      setUnreadable(false);
    }
  }, [value]);

  const onWords = (raw: string) => {
    // Words only: digits and symbols are dropped as they're typed (figures go in the other box).
    const text = raw.replace(/[^A-Za-z\s-]/g, "");
    typingWords.current = true;
    setWords(text);
    if (!text.trim()) {
      setUnreadable(false);
      onChange(0);
      return;
    }
    const parsed = wordsToPrice(text);
    setUnreadable(parsed === null);
    if (parsed !== null) onChange(parsed);
  };

  return (
    <div className="space-y-2 sm:col-span-2">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={`${label} (in figures)`}>
          <FormInput
            type="number"
            min={0}
            placeholder="Leave blank or 0 for “Price on request”"
            value={value > 0 ? value : ""}
            onChange={(e) => {
              typingWords.current = false;
              onChange(Math.max(0, Math.round(Number(e.target.value) || 0)));
            }}
          />
        </Field>
        <Field label={`${label} (in words)`}>
          <FormInput
            placeholder="e.g. One Crore Twenty Lakh"
            value={words}
            onChange={(e) => onWords(e.target.value)}
            onBlur={() => {
              typingWords.current = false;
              if (!unreadable) setWords(priceToWords(value));
            }}
          />
        </Field>
      </div>
      {unreadable ? (
        <p className="text-xs text-red-700">Couldn’t read that amount. Write it in words, e.g. “One Crore Twenty Lakh” or “Eighty Five Lakh”.</p>
      ) : value > 0 ? (
        <p className="text-xs text-muted">Shows on the website as <strong>{formatINR(value, { short })}</strong>.</p>
      ) : (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
          No price entered. The website will show <strong>“Price on request”</strong>. You’ll be asked to confirm when you save.
        </p>
      )}
    </div>
  );
}

/** Asks before saving a listing without a price. Returns true to go ahead. */
export function confirmNoPrice(value: number) {
  if (value > 0) return true;
  return window.confirm(
    "The price is not mentioned.\n\nThe website will show “Price on request” for this listing.\n\nClick OK to save without a price, or Cancel to go back and enter one.",
  );
}
