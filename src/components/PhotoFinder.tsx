"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { averageDescriptors, detectMainFace, loadFaceApi } from "@/lib/face";
import { Gallery, type Photo } from "./Gallery";

type Stage = "intro" | "camera" | "analyzing" | "searching" | "results";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function PhotoFinder({ event }: { event: string }) {
  const [stage, setStage] = useState<Stage>("intro");
  const [modelsReady, setModelsReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Já começa a baixar os modelos enquanto a pessoa lê a página.
  useEffect(() => {
    loadFaceApi()
      .then(() => setModelsReady(true))
      .catch(() => setError("Não foi possível carregar o reconhecimento facial. Recarregue a página."));
  }, []);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);
  useEffect(() => stopCamera, [stopCamera]);

  async function openCamera() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      setStage("camera");
      // espera o <video> montar
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setError("Não conseguimos acessar a câmera. Libere a permissão ou envie uma foto da galeria.");
    }
  }

  async function search(descriptor: number[]) {
    setStage("searching");
    try {
      const res = await fetch("/api/search", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ event, descriptor }),
      });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { photos: Photo[] };
      setPhotos(data.photos);
      setStage("results");
    } catch {
      setError("Deu algo errado na busca. Tente de novo em instantes.");
      setStage("intro");
    }
  }

  async function captureFromCamera() {
    const video = videoRef.current;
    if (!video || !video.videoWidth || capturing) return;
    setError(null);
    setCapturing(true);
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d")!;

    // Captura alguns quadros e faz a média: o resultado fica mais estável.
    const descriptors: number[][] = [];
    let preview: string | null = null;
    for (let i = 0; i < 3; i++) {
      ctx.drawImage(video, 0, 0);
      const face = await detectMainFace(canvas);
      if (face) {
        descriptors.push(face.descriptor);
        preview ??= canvas.toDataURL("image/jpeg", 0.7);
      }
      await sleep(150);
    }
    setCapturing(false);
    if (!descriptors.length) {
      setError("Não encontramos um rosto. Olhe para a câmera, em um lugar bem iluminado.");
      return;
    }
    stopCamera();
    setSelfie(preview);
    await search(averageDescriptors(descriptors));
  }

  async function handleFile(file: File) {
    setError(null);
    setStage("analyzing");
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const face = await detectMainFace(img);
      if (!face) {
        setError("Não encontramos um rosto nessa foto. Tente outra, com o rosto bem visível.");
        setStage("intro");
        return;
      }
      setSelfie(url);
      await search(face.descriptor);
    } catch {
      setError("Não foi possível abrir essa imagem.");
      setStage("intro");
    }
  }

  function restart() {
    setPhotos([]);
    setSelfie(null);
    setError(null);
    setStage("intro");
  }

  return (
    <div className="mt-10">
      {error && (
        <p role="alert" className="mx-auto mb-6 max-w-md rounded-xl bg-red-500/15 px-4 py-3 text-center text-sm text-red-100">
          {error}
        </p>
      )}

      {stage === "intro" && (
        <div className="mx-auto max-w-md rounded-3xl border border-white/10 bg-night/60 p-6 text-center backdrop-blur sm:p-8">
          <div className="mx-auto flex size-24 items-center justify-center rounded-full border-2 border-dashed border-gold/60 text-4xl">
            🤳
          </div>
          <ol className="mt-6 space-y-2 text-left text-sm text-white/75">
            <li><b className="text-gold">1.</b> Tire uma selfie olhando para a câmera, sem óculos escuros.</li>
            <li><b className="text-gold">2.</b> A gente procura seu rosto em todas as fotos do encontro.</li>
            <li><b className="text-gold">3.</b> Baixe suas fotos favoritas.</li>
          </ol>
          <button
            onClick={openCamera}
            disabled={!modelsReady}
            className="mt-7 w-full rounded-full bg-gold py-3.5 font-bold text-night transition hover:bg-gold-soft disabled:opacity-60"
          >
            {modelsReady ? "Tirar selfie" : "Preparando…"}
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            disabled={!modelsReady}
            className="mt-3 w-full rounded-full border border-white/25 py-3 font-semibold text-white/90 transition hover:border-white disabled:opacity-60"
          >
            Escolher foto da galeria
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) handleFile(f);
            }}
          />
          <p className="mt-6 text-xs text-white/50">
            🔒 Sua selfie é analisada aqui no seu aparelho. Ela não é enviada nem armazenada.
          </p>
        </div>
      )}

      {stage === "camera" && (
        <div className="mx-auto max-w-md">
          <div className="relative aspect-[3/4] overflow-hidden rounded-3xl bg-black">
            <video ref={videoRef} playsInline muted className="size-full -scale-x-100 object-cover" />
            <div
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-1/2 h-[62%] w-[58%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-4 border-gold/80 shadow-[0_0_0_9999px_rgba(7,10,28,0.55)]"
            />
          </div>
          <div className="mt-5 flex gap-3">
            <button
              onClick={() => {
                stopCamera();
                setStage("intro");
              }}
              className="flex-1 rounded-full border border-white/25 py-3 font-semibold"
            >
              Voltar
            </button>
            <button
              onClick={captureFromCamera}
              disabled={capturing}
              className="flex-[2] rounded-full bg-gold py-3 font-bold text-night disabled:opacity-70"
            >
              {capturing ? "Analisando…" : "Capturar"}
            </button>
          </div>
        </div>
      )}

      {stage === "analyzing" && (
        <p className="py-16 text-center font-display text-2xl uppercase tracking-wide">Analisando sua foto…</p>
      )}

      {stage === "searching" && (
        <div className="flex flex-col items-center py-16 text-center">
          {selfie && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={selfie} alt="" className="size-28 animate-pulse rounded-full border-4 border-gold object-cover" />
          )}
          <p className="mt-6 font-display text-2xl uppercase tracking-wide">Procurando você nas fotos…</p>
        </div>
      )}

      {stage === "results" && <Gallery photos={photos} selfie={selfie} onRestart={restart} />}
    </div>
  );
}
