"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { downloadUrl, driveUrl, largeUrl, proxyUrl } from "@/lib/photos";
import { ArrowUpRight, ChevronLeft, ChevronRight, Download, ExternalLink, SearchX, X } from "lucide-react";

export type Photo = {
  id: string;
  name: string;
  width: number | null;
  height: number | null;
  /** Miniatura na CDN do Supabase (gerada na indexação) */
  thumb: string | null;
  /** true = semelhança alta; false = "talvez seja você" */
  sure: boolean;
};

/** Quantas miniaturas carregam já de cara (o resto conforme rola a tela). */
const EAGER = 8;

const thumbSources = (p: Photo) => [p.thumb, largeUrl(p.id, 480), proxyUrl(p.id, 400)].filter(Boolean) as string[];
const largeSources = (p: Photo) => [largeUrl(p.id, 1600), proxyUrl(p.id, 1600)];

/** <img> que tenta a próxima fonte se uma falhar. */
function FallbackImg({
  sources,
  ...props
}: { sources: string[] } & Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src">) {
  const [i, setI] = useState(0);
  useEffect(() => setI(0), [sources[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
    <img {...props} src={sources[i]} onError={() => i < sources.length - 1 && setI(i + 1)} />
  );
}

export function Gallery({
  photos,
  selfie,
  elapsed,
  onRestart,
  allPhotosUrl,
}: {
  allPhotosUrl?: string;
  photos: Photo[];
  selfie: string | null;
  elapsed: number | null;
  onRestart: () => void;
}) {
  const sure = photos.filter((p) => p.sure);
  const maybe = photos.filter((p) => !p.sure);
  const ordered = [...sure, ...maybe];
  const [open, setOpen] = useState<number | null>(null);

  // A foto ampliada ganha uma entrada no histórico: o "voltar" do celular fecha a foto
  // e volta para a grade, em vez de sair da página.
  useEffect(() => {
    const onPop = () => setOpen(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const openPhoto = (i: number) => {
    if (open === null) history.pushState({ rm8Photo: true }, "");
    setOpen(i);
  };
  const changePhoto = (i: number | null) => {
    if (i !== null) return setOpen(i);
    if (history.state?.rm8Photo) history.back(); // dispara popstate → fecha
    else setOpen(null);
  };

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
            {elapsed !== null && <span className="text-white/35"> · {elapsed}s</span>}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <button onClick={onRestart} className="rounded-full border border-white/25 px-5 py-2.5 text-sm font-semibold hover:border-white">
            Tirar outra selfie
          </button>
          {allPhotosUrl && (
            <a
              href={allPhotosUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-gold px-5 py-2.5 text-sm font-bold text-night hover:bg-gold-soft"
            >
              Ver todas as fotos
              <ArrowUpRight className="size-4" aria-hidden />
            </a>
          )}
        </div>
      </div>

      {photos.length === 0 && (
        <div className="mt-10 rounded-3xl border border-white/10 bg-night/60 p-8 text-center text-white/70">
          <SearchX className="mx-auto mb-3 size-10 text-gold" strokeWidth={1.5} aria-hidden />
          <p>Não encontramos você nas fotos ainda.</p>
          <p className="mt-2 text-sm">
            Tente outra selfie com boa luz e o rosto de frente. Se as fotos ainda estão sendo enviadas,
            volte mais tarde!
          </p>
        </div>
      )}

      <Grid photos={sure} offset={0} onOpen={openPhoto} />
      {maybe.length > 0 && (
        <>
          <h2 className="mt-12 mb-1 font-display text-2xl uppercase text-white/80">Talvez seja você</h2>
          <p className="text-sm text-white/50">Semelhança menor – confira se é você mesmo.</p>
          <Grid photos={maybe} offset={sure.length} onOpen={openPhoto} />
        </>
      )}

      {allPhotosUrl && photos.length > 0 && (
        <p className="mt-12 text-center text-sm text-white/60">
          Faltou alguma?{" "}
          <a href={allPhotosUrl} target="_blank" rel="noreferrer" className="font-semibold text-gold underline underline-offset-4">
            Ver todas as fotos do encontro no Drive
          </a>
        </p>
      )}

      {/* direto no <body>: dentro da página o cabeçalho fixo ficava por cima do botão de fechar */}
      {open !== null && createPortal(<Lightbox photos={ordered} index={open} onChange={changePhoto} />, document.body)}
    </div>
  );
}

function Grid({ photos, offset, onOpen }: { photos: Photo[]; offset: number; onOpen: (i: number) => void }) {
  if (!photos.length) return null;
  return (
    <ul className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
      {photos.map((p, i) => {
        const eager = offset + i < EAGER;
        return (
          <li key={p.id}>
            <button
              onClick={() => onOpen(offset + i)}
              className="group block aspect-square w-full overflow-hidden rounded-xl bg-white/5"
            >
              <FallbackImg
                sources={thumbSources(p)}
                alt={p.name}
                loading={eager ? "eager" : "lazy"}
                fetchPriority={eager ? "high" : "auto"}
                decoding="async"
                className="size-full object-cover transition duration-300 group-hover:scale-105"
              />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function preload(p?: Photo) {
  if (p) new Image().src = largeSources(p)[0];
}

function Lightbox({ photos, index, onChange }: { photos: Photo[]; index: number; onChange: (i: number | null) => void }) {
  const photo = photos[index];
  const [loaded, setLoaded] = useState(false);
  const go = useCallback(
    (delta: number) => onChange((index + delta + photos.length) % photos.length),
    [index, photos.length, onChange],
  );

  // Já deixa a anterior e a próxima carregando.
  useEffect(() => {
    setLoaded(false);
    preload(photos[(index + 1) % photos.length]);
    preload(photos[(index - 1 + photos.length) % photos.length]);
  }, [index, photos]);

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

  // Deslizar para os lados no celular
  const [touchX, setTouchX] = useState<number | null>(null);

  return (
    <div
      role="dialog"
      aria-modal
      className="fixed inset-0 z-[100] flex flex-col bg-black/95"
      onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touchX === null) return;
        const dx = e.changedTouches[0].clientX - touchX;
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
        setTouchX(null);
      }}
    >
      <div className="flex items-center justify-between p-3 text-sm text-white/70">
        <span>
          {index + 1} / {photos.length}
        </span>
        <button onClick={() => onChange(null)} aria-label="Fechar" className="rounded-full p-2 hover:bg-white/10 hover:text-white">
          <X className="size-6" aria-hidden />
        </button>
      </div>
      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-2">
        {/* Miniatura (já em cache) aparece na hora, enquanto a versão grande carrega */}
        {!loaded && (
          <FallbackImg
            sources={thumbSources(photo)}
            alt=""
            className="absolute max-h-full max-w-full scale-100 object-contain blur-sm"
          />
        )}
        <FallbackImg
          key={photo.id}
          sources={largeSources(photo)}
          alt={photo.name}
          onLoad={() => setLoaded(true)}
          className={`relative max-h-full max-w-full object-contain transition-opacity ${loaded ? "opacity-100" : "opacity-0"}`}
        />
        {photos.length > 1 && (
          <>
            <button onClick={() => go(-1)} aria-label="Anterior" className="absolute left-2 rounded-full bg-white/10 p-3 hover:bg-white/20">
              <ChevronLeft className="size-5" aria-hidden />
            </button>
            <button onClick={() => go(1)} aria-label="Próxima" className="absolute right-2 rounded-full bg-white/10 p-3 hover:bg-white/20">
              <ChevronRight className="size-5" aria-hidden />
            </button>
          </>
        )}
      </div>
      <div className="flex justify-center gap-3 p-4">
        <a href={downloadUrl(photo.id, photo.name)} download className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3 font-bold text-night hover:bg-gold-soft">
          <Download className="size-5" aria-hidden />
          Baixar em alta qualidade
        </a>
        <a href={driveUrl(photo.id)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full border border-white/25 px-5 py-3 font-semibold">
          <ExternalLink className="size-4" aria-hidden />
          Abrir no Drive
        </a>
      </div>
    </div>
  );
}
