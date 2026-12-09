"use client";

import { useCallback, useEffect, useState } from "react";
import { adminFetch, btn, field, shrinkImage } from "./api";
import { ArrowLeft, ArrowRight } from "lucide-react";

type Photo = { id: string; src: string; alt: string };
const HOME_COUNT = 6;

export function PhotosAdmin({ adminKey }: { adminKey: string }) {
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setPhotos((await adminFetch<{ photos: Photo[] }>(adminKey, "/api/admin/site-photos")).photos);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [adminKey]);
  useEffect(() => {
    load();
  }, [load]);

  async function upload(files: FileList) {
    setError(null);
    const list = Array.from(files);
    for (const [i, file] of list.entries()) {
      setUploading(`Enviando ${i + 1} de ${list.length}…`);
      try {
        const img = await shrinkImage(file, 1600);
        await adminFetch(adminKey, "/api/admin/site-photos", {
          method: "POST",
          body: JSON.stringify({ image: img.data, width: img.width, height: img.height, alt: "" }),
        });
      } catch (e) {
        setError(`${file.name}: ${(e as Error).message}`);
      }
    }
    setUploading(null);
    await load();
  }

  async function move(index: number, delta: number) {
    const next = [...photos];
    const [p] = next.splice(index, 1);
    next.splice(index + delta, 0, p);
    setPhotos(next);
    try {
      await adminFetch(adminKey, "/api/admin/site-photos", {
        method: "PATCH",
        body: JSON.stringify({ order: next.map((x) => x.id) }),
      });
    } catch (e) {
      setError((e as Error).message);
      load();
    }
  }

  async function saveAlt(p: Photo, alt: string) {
    if (alt === p.alt) return;
    try {
      await adminFetch(adminKey, "/api/admin/site-photos", { method: "PATCH", body: JSON.stringify({ id: p.id, alt }) });
      setPhotos((list) => list.map((x) => (x.id === p.id ? { ...x, alt } : x)));
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function remove(p: Photo) {
    if (!confirm("Apagar esta foto do site?")) return;
    try {
      await adminFetch(adminKey, `/api/admin/site-photos?id=${p.id}`, { method: "DELETE" });
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-lg text-sm text-white/60">
          As {HOME_COUNT} primeiras aparecem na página inicial (a 1ª em destaque); todas aparecem na Galeria.
          Use as setas para mudar a ordem.
        </p>
        <label className={`${btn} cursor-pointer bg-gold text-night ${uploading ? "pointer-events-none opacity-50" : ""}`}>
          {uploading ?? "+ Adicionar fotos"}
          <input
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files?.length) upload(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
      </div>

      {error && <p className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-100">{error}</p>}

      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {photos.map((p, i) => (
          <li key={p.id} className="overflow-hidden rounded-xl border border-white/10 bg-ink">
            <div className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.src} alt={p.alt} className="aspect-[4/3] w-full object-cover" />
              <span
                className={`absolute left-2 top-2 rounded-full px-2.5 py-1 text-xs font-bold ${
                  i < HOME_COUNT ? "bg-gold text-night" : "bg-night/80 text-white/70"
                }`}
              >
                {i === 0 ? "Destaque" : i < HOME_COUNT ? `Início · ${i + 1}` : "Só na galeria"}
              </span>
            </div>
            <div className="space-y-2 p-3">
              <input
                defaultValue={p.alt}
                onBlur={(e) => saveAlt(p, e.target.value)}
                placeholder="Descrição (ex.: Retiro 2025)"
                className={`${field} py-2 text-sm`}
              />
              <div className="flex items-center gap-2 text-sm">
                <button disabled={i === 0} onClick={() => move(i, -1)} className="rounded-lg bg-white/10 px-3 py-1.5 disabled:opacity-30" aria-label="Mover para antes">
                  <ArrowLeft className="size-4" aria-hidden />
                </button>
                <button disabled={i === photos.length - 1} onClick={() => move(i, 1)} className="rounded-lg bg-white/10 px-3 py-1.5 disabled:opacity-30" aria-label="Mover para depois">
                  <ArrowRight className="size-4" aria-hidden />
                </button>
                <button onClick={() => remove(p)} className="ml-auto text-white/50 hover:text-red-300">
                  Apagar
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {!photos.length && !uploading && <p className="text-white/50">Nenhuma foto ainda. Adicione as fotos do grupo.</p>}
    </div>
  );
}
