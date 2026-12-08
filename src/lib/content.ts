import "server-only";
import { cache } from "react";
import { GALLERY, MEETINGS, type GalleryPhoto, type Meeting } from "@/content/site";
import { db } from "@/lib/supabase";

/** Conteúdo editado no /admin (Supabase). Sem banco (ex.: no build), usa o padrão do código. */

const hasDb = () => !!(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

export function siteFileUrl(path: string) {
  return `${process.env.SUPABASE_URL}/storage/v1/object/public/site/${path}`;
}

type MeetingRow = {
  id: string;
  starts_at: string;
  theme: string;
  description: string | null;
  place: string | null;
  href: string | null;
  photos: string | null;
};

export const toMeeting = (r: MeetingRow): Meeting => ({
  id: r.id,
  date: r.starts_at,
  theme: r.theme,
  description: r.description ?? undefined,
  place: r.place ?? undefined,
  href: r.href ?? undefined,
  photos: r.photos ?? undefined,
});

export const getMeetings = cache(async (): Promise<Meeting[]> => {
  if (!hasDb()) return MEETINGS;
  const { data, error } = await db().from("meetings").select("*").order("starts_at");
  if (error) {
    console.error("[content] encontros:", error.message);
    return MEETINGS;
  }
  return (data as MeetingRow[]).map(toMeeting);
});

type PhotoRow = { id: string; path: string; alt: string; width: number | null; height: number | null };

export const getSitePhotos = cache(async (): Promise<GalleryPhoto[]> => {
  if (!hasDb()) return GALLERY;
  const { data, error } = await db()
    .from("site_photos")
    .select("id, path, alt, width, height")
    .order("position")
    .order("created_at");
  if (error) {
    console.error("[content] fotos:", error.message);
    return GALLERY;
  }
  return (data as PhotoRow[]).map((r) => ({ id: r.id, src: siteFileUrl(r.path), alt: r.alt, width: r.width, height: r.height }));
});

export const getSettings = cache(async (): Promise<Record<string, string>> => {
  if (!hasDb()) return {};
  const { data, error } = await db().from("site_settings").select("key, value");
  if (error) return {};
  return Object.fromEntries((data as { key: string; value: string | null }[]).map((r) => [r.key, r.value ?? ""]));
});

/** URL da logo enviada no /admin, ou null para usar a marca em texto. */
export async function getLogoUrl() {
  const path = (await getSettings()).logo;
  return path ? siteFileUrl(path) : null;
}
