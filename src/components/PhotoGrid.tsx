import type { GalleryPhoto } from "@/content/site";
import { largeUrl } from "@/lib/photos";

/** Grade de fotos fixas; sem fotos cadastradas mostra espaços reservados. */
export function PhotoGrid({ photos, placeholders = 6 }: { photos: GalleryPhoto[]; placeholders?: number }) {
  if (!photos.length) {
    return (
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {Array.from({ length: placeholders }, (_, i) => (
          <li
            key={i}
            className={`flex aspect-[4/3] items-center justify-center rounded-2xl bg-gradient-to-br from-line to-white text-xs font-semibold uppercase tracking-wider text-ink/30 ${
              i === 0 ? "sm:col-span-2 sm:row-span-2 sm:aspect-auto" : ""
            }`}
          >
            Foto do grupo
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {photos.map((p, i) => (
        <li key={p.id ?? p.driveId ?? p.src} className={i === 0 ? "aspect-[4/3] sm:col-span-2 sm:row-span-2 sm:aspect-auto" : "aspect-[4/3]"}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={p.src ?? largeUrl(p.driveId!, i === 0 ? 1200 : 600)}
            alt={p.alt}
            loading={i < 3 ? "eager" : "lazy"}
            className="size-full rounded-2xl object-cover"
          />
        </li>
      ))}
    </ul>
  );
}
