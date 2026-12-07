"use client";

import { useCallback, useEffect, useState } from "react";

export type Photo = {
  id: string;
  name: string;
  width: number | null;
  height: number | null;
  /** true = semelhança alta; false = "talvez seja você" */
  sure: boolean;
};

const thumb = (id: string, w = 800) => `/api/drive/image/${id}?w=${w}`;
const downloadUrl = (id: string) => `https://drive.google.com/uc?export=download&id=${id}`;
const driveUrl = (id: string) => `https://drive.google.com/file/d/${id}/view`;

export function Gallery({
  photos,
  selfie,
  onRestart,
}: {
  photos: Photo[];
  selfie: string | null;
  onRestart: () => void;
}) {
  const sure = photos.filter((p) => p.sure);
  const maybe = photos.filter((p) => !p.sure);
  const ordered = [...sure, ...maybe];
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div>
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
        {selfie && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={selfie} alt="Sua selfie" className="size-16 rounded-full border-2 border-gold object-cover" />
        )}
        <div className="flex-1">
          <p className="font-display text-3xl uppercase">
            {sure.length ? `${sure.length} foto${sure.length > 1 ? "s" : ""} com você` : "Nenhuma foto certeira"}
          </p>
          <p className="text-sm text-white/60">
            {maybe.length > 0 && `+ ${maybe.length} que talvez sejam você. `}
            Toque numa foto para ampliar e baixar.
          </p>
        </div>
        <button onClick={onRestart} className="rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold hover:border-white">
          Tirar outra selfie
        </button>
      </div>

      {photos.length === 0 && (
        <div className="mt-10 rounded-3xl border border-white/10 bg-night/60 p-8 text-center text-white/70">
          <p>Não encontramos você nas fotos ainda. 😕</p>
          <p className="mt-2 text-sm">
            Tente outra selfie com boa luz e o rosto de frente. Se as fotos ainda estão sendo enviadas,
            volte mais tarde!
          </p>
        </div>
      )}

      <Grid photos={sure} offset={0} onOpen={setOpen} />
      {maybe.length > 0 && (
        <>
          <h2 className="mt-12 mb-1 font-display text-2xl uppercase text-white/80">Talvez seja você</h2>
          <p className="text-sm text-white/50">Semelhança menor – confira se é você mesmo.</p>
          <Grid photos={maybe} offset={sure.length} onOpen={setOpen} />
        </>
      )}

      {open !== null && <Lightbox photos={ordered} index={open} onChange={setOpen} />}
    </div>
  );
}

function Grid({ photos, offset, onOpen }: { photos: Photo[]; offset: number; onOpen: (i: number) => void }) {
  if (!photos.length) return null;
  return (
    <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
      {photos.map((p, i) => (
        <li key={p.id}>
          <button
            onClick={() => onOpen(offset + i)}
            className="group block aspect-square w-full overflow-hidden rounded-xl bg-white/5"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={thumb(p.id, 400)}
              alt={p.name}
              loading="lazy"
              className="size-full object-cover transition duration-300 group-hover:scale-105"
            />
          </button>
        </li>
      ))}
    </ul>
  );
}

function Lightbox({ photos, index, onChange }: { photos: Photo[]; index: number; onChange: (i: number | null) => void }) {
  const photo = photos[index];
  const go = useCallback(
    (delta: number) => onChange((index + delta + photos.length) % photos.length),
    [index, photos.length, onChange],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onChange(null);
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [go, onChange]);

  return (
    <div role="dialog" aria-modal className="fixed inset-0 z-50 flex flex-col bg-black/95">
      <div className="flex items-center justify-between p-3 text-sm text-white/70">
        <span>
          {index + 1} / {photos.length}
        </span>
        <button onClick={() => onChange(null)} aria-label="Fechar" className="rounded-full px-3 py-1 text-2xl hover:text-white">
          ✕
        </button>
      </div>
      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-2">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img key={photo.id} src={thumb(photo.id, 1600)} alt={photo.name} className="max-h-full max-w-full object-contain" />
        {photos.length > 1 && (
          <>
            <button onClick={() => go(-1)} aria-label="Anterior" className="absolute left-2 rounded-full bg-white/10 px-4 py-3 text-xl hover:bg-white/20">
              ‹
            </button>
            <button onClick={() => go(1)} aria-label="Próxima" className="absolute right-2 rounded-full bg-white/10 px-4 py-3 text-xl hover:bg-white/20">
              ›
            </button>
          </>
        )}
      </div>
      <div className="flex justify-center gap-3 p-4">
        <a href={downloadUrl(photo.id)} className="rounded-full bg-gold px-6 py-3 font-bold text-night hover:bg-gold-soft">
          Baixar em alta qualidade
        </a>
        <a href={driveUrl(photo.id)} target="_blank" rel="noreferrer" className="rounded-full border border-white/25 px-5 py-3 font-semibold">
          Abrir no Drive
        </a>
      </div>
    </div>
  );
}
