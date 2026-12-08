import type { Metadata } from "next";
import Link from "next/link";
import { PhotoGrid } from "@/components/PhotoGrid";
import { getSitePhotos } from "@/lib/content";

export const metadata: Metadata = { title: "Galeria" };
export const revalidate = 600;

export default async function GaleriaPage() {
  const photos = await getSitePhotos();
  return (
    <div className="mx-auto max-w-6xl px-5 py-14">
      <p className="text-xs font-semibold uppercase tracking-poster text-royal">Galeria</p>
      <h1 className="mt-3 font-display text-6xl uppercase">Nossos momentos</h1>
      <p className="mt-3 max-w-xl text-ink/60">
        Participou do Metamorfose?{" "}
        <Link href="/fotos/metamorfose" className="font-semibold text-royal underline">
          Encontre as fotos em que você aparece
        </Link>
        .
      </p>
      <div className="mt-10">
        <PhotoGrid photos={photos} placeholders={9} />
      </div>
    </div>
  );
}
