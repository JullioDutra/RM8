import type { Metadata } from "next";
import { Indexer } from "@/components/Indexer";
import { EVENTS } from "@/lib/events";

export const metadata: Metadata = { title: "Admin · Indexar fotos", robots: { index: false } };

export default function AdminPage() {
  return (
    <div className="bg-night text-white">
    <div className="mx-auto max-w-3xl px-5 py-12">
      <h1 className="font-display text-5xl uppercase">Indexar fotos</h1>
      <p className="mt-3 text-white/65">
        Lê as fotos da pasta do Drive, encontra os rostos e salva no banco para a busca por selfie.
        O processamento roda aqui no navegador – deixe esta aba aberta até terminar. Pode rodar de
        novo sempre que novas fotos forem adicionadas: só as novas são processadas.
      </p>
      <Indexer events={EVENTS.map((e) => ({ slug: e.slug, name: e.name }))} />
    </div>
    </div>
  );
}
