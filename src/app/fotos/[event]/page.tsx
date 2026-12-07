import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PhotoFinder } from "@/components/PhotoFinder";
import { EVENTS, getEvent } from "@/lib/events";

type Props = { params: Promise<{ event: string }> };

export function generateStaticParams() {
  return EVENTS.map((e) => ({ event: e.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = getEvent((await params).event);
  return { title: event ? `Minhas fotos · ${event.name}` : "Fotos" };
}

export default async function FotosPage({ params }: Props) {
  const event = getEvent((await params).event);
  if (!event) notFound();

  return (
    <div className="bg-royal-texture min-h-[calc(100dvh-4rem)]">
      <div className="mx-auto max-w-5xl px-5 pt-12 pb-20">
        <p className="text-center text-[11px] font-semibold uppercase tracking-poster text-white/70">
          {event.subtitle}
        </p>
        <h1 className="mt-3 text-center font-display text-6xl uppercase leading-none text-gold sm:text-8xl">
          {event.name}
        </h1>
        <p className="mx-auto mt-4 max-w-md text-center text-white/75">
          Tire uma selfie e encontre todas as fotos do encontro em que você aparece.
        </p>
        <PhotoFinder event={event.slug} />
      </div>
    </div>
  );
}
