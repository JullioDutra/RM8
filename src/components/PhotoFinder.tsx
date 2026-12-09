"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { averageDescriptors, detectInPhoto, detectSelfie, fileToCanvas, similarity, toCanvas, warmup } from "@/lib/face";
import { Gallery, type Photo } from "./Gallery";
import { ArrowUpRight, Camera, ImageUp, Lock, ScanFace } from "lucide-react";

type Stage = "intro" | "camera" | "analyzing" | "searching" | "results";
type FaceState = "loading" | "none" | "far" | "ok";

/** Lado maior do quadro analisado: rosto de selfie fica com ~150px, suficiente e rápido. */
const FRAME_SIDE = 480;
/** Quadros bons seguidos para capturar automaticamente. */
const AUTO_FRAMES = 3;
/** Rosto precisa ocupar ao menos esta fração da largura do quadro. */
const MIN_FACE_RATIO = 0.18;

export function PhotoFinder({ event, allPhotosUrl }: { event: string; allPhotosUrl?: string }) {
  const [stage, setStage] = useState<Stage>("intro");
  const [ready, setReady] = useState(false);
  const [faceState, setFaceState] = useState<FaceState>("loading");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [selfie, setSelfie] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState<number | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const bufferRef = useRef<number[][]>([]);
  const frameRef = useRef<HTMLCanvasElement | null>(null);
  const capturedRef = useRef(false);
  const startRef = useRef(0);
  const cameraRef = useRef<HTMLDivElement>(null);
  const [debug, setDebug] = useState<Record<string, number> | null>(null);
  const mark = useCallback((k: string, ms: number) => setDebug((d) => (d ? { ...d, [k]: Math.round(ms) } : d)), []);
  /** Último erro técnico (só aparece com ?debug=1). */
  const [debugError, setDebugError] = useState<string | null>(null);

  // Resultados guardados na aba: voltar do download/Drive (ou recarregar) mostra as
  // mesmas fotos em vez de pedir outra selfie.
  const saveKey = `rm8-results-${event}`;
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(saveKey) ?? "null") as
        | { photos: Photo[]; selfie: string | null; at: number }
        | null;
      if (saved && Date.now() - saved.at < 6 * 3600_000) {
        setPhotos(saved.photos);
        setSelfie(saved.selfie);
        setStage("results");
      }
    } catch {
      /* armazenamento indisponível (modo privado) – segue normal */
    }
  }, [saveKey]);
  useEffect(() => {
    if (stage !== "results") return;
    try {
      sessionStorage.setItem(saveKey, JSON.stringify({ photos, selfie, at: Date.now() }));
    } catch {
      /* sem espaço / modo privado */
    }
  }, [stage, photos, selfie, saveKey]);

  // Assim que a página abre: baixa os modelos, compila na GPU e acorda a API.
  useEffect(() => {
    if (new URLSearchParams(location.search).has("debug")) setDebug({});
    const t = performance.now();
    warmup((e) => setDebugError(`preparo: ${String((e as Error)?.message ?? e)}`)).then(() => {
      mark("preparo (modelos + GPU)", performance.now() - t);
      setReady(true);
    });
    fetch("/api/search").catch(() => {});
  }, [mark]);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);
  useEffect(() => stopCamera, [stopCamera]);

  const search = useCallback(
    async (descriptor: number[]) => {
      setStage("searching");
      const t = performance.now();
      try {
        const res = await fetch("/api/search", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ event, descriptor }),
        });
        if (!res.ok) throw new Error();
        const data = (await res.json()) as { photos: Photo[] };
        mark("busca no servidor", performance.now() - t);
        setPhotos(data.photos);
        setElapsed(Math.round((performance.now() - startRef.current) / 100) / 10);
        setStage("results");
      } catch {
        setError("Deu algo errado na busca. Tente de novo em instantes.");
        setStage("intro");
      }
    },
    [event, mark],
  );

  const capture = useCallback(() => {
    const buf = bufferRef.current;
    if (!buf.length || capturedRef.current) return;
    capturedRef.current = true;
    setSelfie(frameRef.current?.toDataURL("image/jpeg", 0.7) ?? null);
    stopCamera();
    mark("clique → captura", performance.now() - startRef.current);
    search(averageDescriptors(buf.slice(-AUTO_FRAMES)));
  }, [search, stopCamera, mark]);

  // Liga a câmera ao <video> só depois que ele existe na tela (no iPhone o elemento
  // podia ainda não estar montado e o vídeo ficava preto, sem nunca capturar).
  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (stage !== "camera" || !video || !stream || video.srcObject === stream) return;
    video.srcObject = stream;
    video.play().catch((e) => setDebugError(`play: ${String(e?.message ?? e)}`));
  }, [stage]);

  // Análise ao vivo da câmera: quando o rosto fica estável, captura sozinho.
  useEffect(() => {
    if (stage !== "camera" || !ready) return;
    let active = true;
    const canvas = document.createElement("canvas");
    let firstFrame = true;
    setFaceState("none");

    let failures = 0;
    (async () => {
      while (active && !capturedRef.current) {
        try {
          const video = videoRef.current;
          if (!video || video.readyState < 2 || !video.videoWidth) {
            await new Promise((r) => setTimeout(r, 100));
            continue;
          }
          const tf = performance.now();
          toCanvas(video, FRAME_SIDE, canvas);
          const face = await detectSelfie(canvas);
          mark(firstFrame ? "1º quadro" : "análise por quadro", performance.now() - tf);
          firstFrame = false;
          if (!active) break;

          const buf = bufferRef.current;
          if (!face) {
            setFaceState("none");
            buf.length = 0;
          } else if (face.box.width / canvas.width < MIN_FACE_RATIO) {
            setFaceState("far");
            buf.length = 0;
          } else {
            setFaceState("ok");
            // Se o rosto mudou muito (outra pessoa entrou), recomeça.
            if (buf.length && similarity(face.descriptor, averageDescriptors(buf)) < 0.5) buf.length = 0;
            buf.push(face.descriptor);
            if (buf.length > AUTO_FRAMES) buf.shift();
            frameRef.current = canvas;
          }
          setProgress(Math.min(1, buf.length / AUTO_FRAMES));
          if (buf.length >= AUTO_FRAMES) capture();
          failures = 0;
        } catch (e) {
          // antes um erro aqui parava a análise em silêncio e a foto nunca era tirada
          setDebugError(`quadro: ${String((e as Error)?.message ?? e)}`);
          if (++failures >= 5) {
            stopCamera();
            setStage("intro");
            setError("Não conseguimos analisar a câmera neste aparelho. Toque em “Escolher foto da galeria” e envie uma selfie.");
            break;
          }
          await new Promise((r) => setTimeout(r, 300));
        }
        await new Promise((r) => requestAnimationFrame(r));
      }
    })();

    return () => {
      active = false;
    };
  }, [stage, ready, capture, mark, stopCamera]);

  async function openCamera() {
    setError(null);
    bufferRef.current = [];
    capturedRef.current = false;
    setProgress(0);
    setFaceState("loading");
    const t = performance.now();
    startRef.current = t;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        // 640x480 abre mais rápido e é mais que suficiente para o rosto.
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      mark("abrir câmera", performance.now() - t);
      setStage("camera");
      requestAnimationFrame(() => cameraRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }));
    } catch {
      setError("Não conseguimos acessar a câmera. Libere a permissão ou envie uma foto da galeria.");
    }
  }

  async function handleFile(file: File) {
    setError(null);
    setStage("analyzing");
    startRef.current = performance.now();
    try {
      const canvas = await fileToCanvas(file, 1024);
      await warmup();
      const face = await detectInPhoto(canvas);
      if (!face) {
        setError("Não encontramos um rosto nessa foto. Tente outra, com o rosto bem visível.");
        setStage("intro");
        return;
      }
      setSelfie(toCanvas(canvas, 320).toDataURL("image/jpeg", 0.7));
      await search(face.descriptor);
    } catch (e) {
      setDebugError(`galeria: ${String((e as Error)?.message ?? e)}`);
      setError("Não foi possível abrir essa imagem.");
      setStage("intro");
    }
  }

  function restart() {
    try {
      sessionStorage.removeItem(saveKey);
    } catch {}
    setPhotos([]);
    setSelfie(null);
    setError(null);
    setElapsed(null);
    setStage("intro");
  }

  const hint: Record<FaceState, string> = {
    loading: "Preparando o reconhecimento…",
    none: "Posicione seu rosto no oval",
    far: "Aproxime um pouco o rosto",
    ok: "Perfeito, fique paradinho…",
  };

  return (
    <div className="mt-10">
      {error && (
        <p role="alert" className="mx-auto mb-6 max-w-md rounded-xl bg-red-500/15 px-4 py-3 text-center text-sm text-red-100">
          {error}
        </p>
      )}

      {stage === "intro" && (
        <div className="mx-auto max-w-md rounded-3xl border border-white/10 bg-night/60 p-6 text-center backdrop-blur sm:p-8">
          <div className="mx-auto flex size-24 items-center justify-center rounded-full border-2 border-dashed border-gold/60 text-gold">
            <ScanFace className="size-11" strokeWidth={1.5} aria-hidden />
          </div>
          <ol className="mt-6 space-y-2 text-left text-sm text-white/75">
            <li><b className="text-gold">1.</b> Abra a câmera e olhe para ela, sem óculos escuros.</li>
            <li><b className="text-gold">2.</b> A foto é tirada sozinha quando seu rosto for reconhecido.</li>
            <li><b className="text-gold">3.</b> Pronto: aparecem só as fotos em que você está.</li>
          </ol>
          <button
            onClick={openCamera}
            className="mt-7 flex w-full items-center justify-center gap-2 rounded-full bg-gold py-3.5 font-bold text-night transition hover:bg-gold-soft"
          >
            <Camera className="size-5" aria-hidden />
            Tirar selfie
          </button>
          <button
            onClick={() => fileRef.current?.click()}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-white/25 py-3 font-semibold text-white/90 transition hover:border-white"
          >
            <ImageUp className="size-5" aria-hidden />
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
          {allPhotosUrl && (
            <a
              href={allPhotosUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-gold underline-offset-4 hover:underline"
            >
              Ver todas as fotos no Drive
              <ArrowUpRight className="size-4" aria-hidden />
            </a>
          )}
          <p className="mt-6 flex items-start justify-center gap-1.5 text-xs text-white/50">
            <Lock className="mt-px size-3.5 shrink-0" aria-hidden />
            Sua selfie é analisada aqui no seu aparelho. Ela não é enviada nem armazenada.
          </p>
        </div>
      )}

      {stage === "camera" && (
        <div ref={cameraRef} className="mx-auto max-w-md">
          <div className="relative aspect-[3/4] overflow-hidden rounded-3xl bg-black">
            <video ref={videoRef} playsInline muted autoPlay className="size-full -scale-x-100 object-cover" />
            <div
              aria-hidden
              className="pointer-events-none absolute left-1/2 top-[45%] h-[58%] w-[62%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border-4 shadow-[0_0_0_9999px_rgba(7,10,28,0.55)] transition-colors duration-200"
              style={{ borderColor: faceState === "ok" ? "#22c55e" : "rgba(255,199,44,.85)" }}
            />
            <div className="absolute inset-x-10 bottom-14 h-1.5 overflow-hidden rounded-full bg-white/20">
              <div className="h-full bg-green-500 transition-all duration-200" style={{ width: `${progress * 100}%` }} />
            </div>
            <p className="absolute inset-x-0 bottom-5 text-center text-sm font-semibold drop-shadow" aria-live="polite">
              {ready ? hint[faceState] : hint.loading}
            </p>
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
              onClick={capture}
              disabled={faceState !== "ok"}
              className="flex-[2] rounded-full bg-gold py-3 font-bold text-night transition disabled:opacity-50"
            >
              Capturar agora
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

      {debug && (
        <pre className="mx-auto mb-6 max-w-md rounded-xl bg-black/60 p-3 text-xs text-green-300">
          {Object.entries(debug).map(([k, v]) => `${k}: ${v} ms`).join("\n") || "debug ligado"}
          {debugError && `\nERRO ${debugError}`}
        </pre>
      )}

      {stage === "results" && <Gallery photos={photos} selfie={selfie} elapsed={elapsed} onRestart={restart} allPhotosUrl={allPhotosUrl} />}
    </div>
  );
}
