"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ResaleProperty } from "@/lib/types";
import { deleteListingDoc, saveListingDoc } from "@/lib/firebase-data";
import { csvToList, listToCsv, slugify, slugTyping } from "@/lib/slug";
import { resaleProperties } from "@/lib/data";
import { AdminPageHeader, Field, FormCard, FormInput, FormSelect, FormTextarea } from "./form";
import PriceField, { confirmNoPrice } from "./PriceField";
import { checkSlug, finishSlugChange } from "./slug-check";
import { ImageUploadField, VideoUploadField } from "./MediaFields";

const empty: ResaleProperty = {
  slug: "",
  title: "",
  propertyType: "apartment",
  price: 0,
  bhk: 2,
  bathrooms: 2,
  balconies: 1,
  carpetArea: 0,
  builtUpArea: 0,
  floor: "",
  totalFloors: 0,
  facing: "",
  furnishing: "semi-furnished",
  furnishingDetails: [],
  parking: "1 Covered",
  ageYears: 0,
  readyToMove: true,
  ownership: "Freehold",
  city: "Bengaluru",
  locality: "",
  address: "",
  lat: 12.97,
  lng: 77.59,
  images: [],
  amenities: [],
  description: "",
  postedOn: new Date().toISOString().slice(0, 10),
  published: true,
  featured: false,
};

export default function ResaleForm({ initial }: { initial?: ResaleProperty }) {
  const router = useRouter();
  const isEdit = !!initial?.slug;
  const originalSlug = initial?.slug;
  const [form, setForm] = useState<ResaleProperty>(initial ?? empty);
  const [slugEdited, setSlugEdited] = useState(isEdit);
  const [amenitiesText, setAmenitiesText] = useState(listToCsv(initial?.amenities));
  const [furnishText, setFurnishText] = useState(listToCsv(initial?.furnishingDetails));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const set = <K extends keyof ResaleProperty>(key: K, value: ResaleProperty[K]) => setForm((f) => ({ ...f, [key]: value }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setMessage("");
    if (!confirmNoPrice(form.price)) return;
    setSaving(true);
    try {
      const builtIn = resaleProperties.map((p) => p.slug);
      const { slug, error: slugError, renamed } = await checkSlug("resaleProperties", form.slug, form.title, originalSlug, builtIn);
      if (slugError) {
        setError(slugError);
        return;
      }
      await saveListingDoc("resaleProperties", slug, {
        ...form,
        slug,
        images: form.images ?? [],
        videoUrl: form.videoUrl || "",
        videoStoragePath: form.videoStoragePath || "",
        amenities: csvToList(amenitiesText),
        furnishingDetails: csvToList(furnishText),
        series: form.series?.trim() || "",
        published: form.published !== false,
      } as unknown as Record<string, unknown>);
      if (renamed && originalSlug) await finishSlugChange("resaleProperties", originalSlug, slug, builtIn);
      setForm((f) => ({ ...f, slug }));
      setMessage("Saved.");
      if (!isEdit || renamed) router.replace(`/admin/resale/edit/?slug=${encodeURIComponent(slug)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    if (!initial?.slug || !confirm("Delete this listing permanently?")) return;
    await deleteListingDoc("resaleProperties", initial.slug);
    router.replace("/admin/resale/");
  };

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <AdminPageHeader
        title={isEdit ? `Edit: ${form.title || form.slug}` : "Add resale property"}
        action={
          <div className="flex gap-2">
            {isEdit && (
              <button type="button" onClick={onDelete} className="btn-outline py-2 text-xs text-red-700">Delete</button>
            )}
            <button type="submit" className="btn-primary py-2 text-xs" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
          </div>
        }
      />
      {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {message && <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{message}</p>}

      <FormCard title="Basics">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Title">
            <FormInput required value={form.title} onChange={(e) => { set("title", e.target.value); if (!slugEdited) set("slug", slugify(e.target.value)); }} />
          </Field>
          <Field label="Slug" hint="Page address, e.g. 2-bhk-celestial-city. Must be unique."><FormInput required value={form.slug} onChange={(e) => { setSlugEdited(true); set("slug", slugTyping(e.target.value)); }} /></Field>
          <Field label="Property type">
            <FormSelect value={form.propertyType} onChange={(e) => set("propertyType", e.target.value)}>
              <option value="apartment">Apartment</option>
              <option value="villa">Villa</option>
              <option value="independent-house">Independent House</option>
              <option value="penthouse">Penthouse</option>
              <option value="plot">Plot</option>
            </FormSelect>
          </Field>
          <PriceField label="Price (INR)" value={form.price || 0} onChange={(v) => set("price", v)} />
          <Field label="BHK"><FormInput type="number" value={form.bhk || ""} onChange={(e) => set("bhk", Number(e.target.value) || 0)} /></Field>
          <Field label="Bathrooms"><FormInput type="number" value={form.bathrooms || ""} onChange={(e) => set("bathrooms", Number(e.target.value) || 0)} /></Field>
          <Field label="Carpet area"><FormInput type="number" value={form.carpetArea || ""} onChange={(e) => set("carpetArea", Number(e.target.value) || 0)} /></Field>
          <Field label="Built-up area"><FormInput type="number" value={form.builtUpArea || ""} onChange={(e) => set("builtUpArea", Number(e.target.value) || 0)} /></Field>
          <Field label="Furnishing">
            <FormSelect value={form.furnishing} onChange={(e) => set("furnishing", e.target.value as ResaleProperty["furnishing"])}>
              {!["furnished", "semi-furnished", "unfurnished"].includes(form.furnishing) && (
                <option value={form.furnishing} disabled hidden>Select furnishing</option>
              )}
              <option value="furnished">Furnished</option>
              <option value="semi-furnished">Semi-Furnished</option>
              <option value="unfurnished">Unfurnished</option>
            </FormSelect>
          </Field>
          <Field label="Parking"><FormInput value={form.parking} onChange={(e) => set("parking", e.target.value)} /></Field>
          <Field label="Tower / block"><FormInput value={form.tower || ""} onChange={(e) => set("tower", e.target.value || undefined)} /></Field>
          <Field label="Series (optional)"><FormInput placeholder="e.g. 05 series" value={form.series || ""} onChange={(e) => set("series", e.target.value || undefined)} /></Field>
          <Field label="Unit number"><FormInput value={form.unitNo || ""} onChange={(e) => set("unitNo", e.target.value || undefined)} /></Field>
          <Field label="Possession (e.g. July 2027)"><FormInput value={form.possession || ""} onChange={(e) => set("possession", e.target.value || undefined)} /></Field>
          <Field label="Floor"><FormInput value={form.floor} onChange={(e) => set("floor", e.target.value)} /></Field>
          <Field label="Total floors"><FormInput type="number" value={form.totalFloors || ""} onChange={(e) => set("totalFloors", Number(e.target.value) || 0)} /></Field>
          <Field label="Facing"><FormInput value={form.facing} onChange={(e) => set("facing", e.target.value)} /></Field>
          <Field label="Age (years)"><FormInput type="number" value={form.ageYears || ""} onChange={(e) => set("ageYears", Number(e.target.value) || 0)} /></Field>
          <Field label="Ownership"><FormInput value={form.ownership} onChange={(e) => set("ownership", e.target.value)} /></Field>
          <Field label="Posted on"><FormInput type="date" value={form.postedOn?.slice(0, 10) || ""} onChange={(e) => set("postedOn", e.target.value)} /></Field>
        </div>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.published !== false} onChange={(e) => set("published", e.target.checked)} /> Published</label>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={!!form.featured} onChange={(e) => set("featured", e.target.checked)} /> Featured</label>
          <label className="inline-flex items-center gap-2"><input type="checkbox" checked={!!form.readyToMove} onChange={(e) => set("readyToMove", e.target.checked)} /> Ready to move</label>
        </div>
      </FormCard>

      <FormCard title="Location">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="City"><FormInput value={form.city} onChange={(e) => set("city", e.target.value)} /></Field>
          <Field label="Locality"><FormInput value={form.locality} onChange={(e) => set("locality", e.target.value)} /></Field>
          <Field label="Address" className="sm:col-span-2"><FormInput value={form.address} onChange={(e) => set("address", e.target.value)} /></Field>
          <Field label="Latitude"><FormInput type="number" step="any" value={form.lat} onChange={(e) => set("lat", Number(e.target.value))} /></Field>
          <Field label="Longitude"><FormInput type="number" step="any" value={form.lng} onChange={(e) => set("lng", Number(e.target.value))} /></Field>
        </div>
      </FormCard>

      <FormCard title="Details & media">
        <Field label="Description"><FormTextarea required value={form.description} onChange={(e) => set("description", e.target.value)} /></Field>
        <Field label="Amenities (comma-separated)"><FormTextarea value={amenitiesText} onChange={(e) => setAmenitiesText(e.target.value)} /></Field>
        <Field label="Furnishing details (comma-separated)"><FormTextarea value={furnishText} onChange={(e) => setFurnishText(e.target.value)} /></Field>
        <ImageUploadField kind="resale" slug={form.slug || slugify(form.title)} images={form.images} onChange={(images) => set("images", images)} />
        <VideoUploadField kind="resale" slug={form.slug || slugify(form.title)} videoUrl={form.videoUrl} videoStoragePath={form.videoStoragePath} onChange={(v) => setForm((f) => ({ ...f, ...v }))} />
      </FormCard>
    </form>
  );
}
