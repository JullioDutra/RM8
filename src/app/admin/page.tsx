import type { Metadata } from "next";
import { AdminApp } from "@/components/admin/AdminApp";
import { EVENTS } from "@/lib/events";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default function AdminPage() {
  return (
    <div className="bg-night text-white">
      <div className="mx-auto max-w-4xl px-5 py-12">
        <h1 className="font-display text-5xl uppercase">Administração</h1>
        <p className="mt-3 text-white/65">
          Encontros, fotos e logo do site. As mudanças aparecem no site na hora. Em &quot;Indexar fotos&quot;,
          o processamento roda aqui no navegador: deixe a aba aberta até terminar.
        </p>
        <AdminApp events={EVENTS.map((e) => ({ slug: e.slug, name: e.name }))} />
      </div>
    </div>
  );
}
