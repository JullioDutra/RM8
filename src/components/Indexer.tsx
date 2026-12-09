"use client";

import { useEffect, useRef, useState } from "react";
import { detectAllFaces, loadFaceApi, loadImage, toCanvas } from "@/lib/face";
import { Check, CircleCheck, X } from "lucide-react";

type Pending = { id: string; name: string; width?: number; height?: number };
type Status = { total: number; indexed: number; faces: number; pending: Pending[] };
type LogLine = { name: string; faces?: number; error?: string };

const KEY = "rm8-admin-key";
const WORKERS = 2;
/** Resolução usada para achar rostos: maior = acha rostos menores em fotos de grupo. */
const INDEX_WIDTH = 2048;
const THUMB_SIDE = 480;

/** Erro da placa de vídeo do navegador: não adianta continuar, tem que recarregar a página. */
class GpuError extends Error {}
const GPU_MSG =
  "A placa de vídeo do navegador travou. Recarregue a página (F5) e clique em Indexar de novo – continua de onde parou.";
const isGpuError = (e: unknown) =>
  e instanceof GpuError || /shader|webgl|context lost|CONTEXT_LOST|texture/i.test(String((e as Error)?.message ?? e));

/** Miniatura leve (WebP ~30 KB; JPEG no Safari, que não gera WebP). */
function makeThumb(img: HTMLImageElement) {
  const c = toCanvas(img, THUMB_SIDE);
  const webp = c.toDataURL("image/webp", 0.78);
  return webp.startsWith("data:image/webp") ? webp : c.toDataURL("image/jpeg", 0.8);
}

export function Indexer({ events, adminKey }: { events: { slug: string; name: string }[]; adminKey?: string }) {
  const [password, setPassword] = useState(adminKey ?? "");
  const [event, setEvent] = useState(events[0]?.slug ?? "");
  const [status, setStatus] = useState<Status | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(0);
  const [current, setCurrent] = useState<string | null>(null);
  const [log, setLog] = useState<LogLine[]>([]);
  const [reindexAll, setReindexAll] = useState(false);
  const stopRef = useRef(false);
  /** Foto já processada com vários rostos: usada para conferir se a GPU ainda funciona. */
  const canaryRef = useRef<{ img: HTMLImageElement; faces: number } | null>(null);

  useEffect(() => {
    if (!adminKey) setPassword(sessionStorage.getItem(KEY) ?? "");
  }, [adminKey]);

  async function check(all = reindexAll) {
    setBusy(true);
    setError(null);
    sessionStorage.setItem(KEY, password);
    try {
      const res = await fetch(`/api/admin/pending?event=${event}${all ? "&all=1" : ""}`, { headers: { "x-admin-key": password } });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Erro");
      setStatus(data);
    } catch (e) {
      setError((e as Error).message);
      setStatus(null);
    } finally {
      setBusy(false);
    }
  }

  async function processOne(p: Pending) {
    const img = await loadImage(`/api/drive/image/${p.id}?w=${INDEX_WIDTH}`);
    const faces = await detectAllFaces(img);
    if (faces.length >= 3 && !canaryRef.current) canaryRef.current = { img, faces: faces.length };
    if (!faces.length && canaryRef.current) {
      // "0 rostos" pode ser a GPU travada em silêncio: confere numa foto que tinha rostos
      const again = await detectAllFaces(canaryRef.current.img);
      if (again.length < canaryRef.current.faces / 2) throw new GpuError(GPU_MSG);
    }
    const thumb = makeThumb(img);
    const res = await fetch("/api/admin/photos", {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-key": password },
      body: JSON.stringify({
        event,
        driveFileId: p.id,
        name: p.name,
        width: p.width ?? img.naturalWidth,
        height: p.height ?? img.naturalHeight,
        faces: faces.map((f) => ({ descriptor: f.descriptor, box: f.box })),
        thumb,
      }),
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? `HTTP ${res.status}`);
    return faces.length;
  }

  async function run() {
    if (!status) return;
    stopRef.current = false;
    setRunning(true);
    setDone(0);
    setLog([]);
    setError(null);
    try {
      await loadFaceApi("index");
    } catch {
      setError("Falha ao carregar os modelos de reconhecimento facial.");
      setRunning(false);
      return;
    }

    const queue = [...status.pending];
    let gpuFailed = false;
    const worker = async () => {
      while (queue.length && !stopRef.current) {
        const p = queue.shift()!;
        setCurrent(p.id);
        let line: LogLine;
        try {
          line = { name: p.name, faces: await processOne(p) };
        } catch (e) {
          if (isGpuError(e)) {
            // nada foi salvo para esta foto; para tudo e pede para recarregar
            stopRef.current = true;
            gpuFailed = true;
            line = { name: p.name, error: "placa de vídeo travou – não salvo" };
          } else {
            line = { name: p.name, error: (e as Error).message };
          }
        }
        setLog((l) => [line, ...l].slice(0, 200));
        setDone((d) => d + 1);
      }
    };
    await Promise.all(Array.from({ length: WORKERS }, worker));
    setRunning(false);
    setCurrent(null);
    setReindexAll(false);
    await check(false);
    if (gpuFailed) setError(GPU_MSG);
  }

  const total = status?.pending.length ?? 0;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const failures = log.filter((l) => l.error).length;

  return (
    <div className="mt-8 space-y-6">
      <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-ink p-5 sm:flex-row">
        <select
          value={event}
          onChange={(e) => setEvent(e.target.value)}
          className="rounded-lg bg-night px-3 py-2.5"
          disabled={running}
        >
          {events.map((e) => (
            <option key={e.slug} value={e.slug}>{e.name}</option>
          ))}
        </select>
        {!adminKey && <input
          type="password"
          placeholder="Senha de admin"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && check()}
          className="flex-1 rounded-lg bg-night px-3 py-2.5"
          disabled={running}
        />}
        <button
          onClick={() => check()}
          disabled={busy || running || !password}
          className="rounded-lg bg-white/10 px-5 py-2.5 font-semibold hover:bg-white/15 disabled:opacity-50"
        >
          {busy ? "Verificando…" : "Verificar Drive"}
        </button>
      </div>

      <label className="flex items-center gap-2 text-sm text-white/70">
        <input
          type="checkbox"
          checked={reindexAll}
          onChange={(e) => {
            setReindexAll(e.target.checked);
            setStatus(null);
          }}
          disabled={running}
        />
        Reprocessar todas as fotos (não só as novas)
      </label>

      {error && <p className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-100">{error}</p>}

      {status && (
        <div className="rounded-2xl border border-white/10 bg-ink p-5">
          <dl className="grid grid-cols-3 gap-4 text-center">
            <Stat label="Fotos no Drive" value={status.total} />
            <Stat label="Já indexadas" value={status.indexed} />
            <Stat label="Rostos salvos" value={status.faces} />
          </dl>

          {total === 0 ? (
            <p className="mt-6 flex items-center justify-center gap-2 text-white/70">
              <CircleCheck className="size-5 text-green-400" aria-hidden /> Tudo indexado.
            </p>
          ) : running ? (
            <div className="mt-6">
              <div className="h-3 overflow-hidden rounded-full bg-white/10">
                <div className="h-full bg-gold transition-all" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-3 flex items-center justify-between text-sm text-white/70">
                <span>{done} / {total} ({pct}%) {failures > 0 && `· ${failures} com erro`}</span>
                <button onClick={() => (stopRef.current = true)} className="rounded-lg border border-white/20 px-3 py-1.5">
                  Parar
                </button>
              </div>
              {current && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`/api/drive/image/${current}?w=400`} alt="" className="mx-auto mt-4 h-40 rounded-lg object-contain" />
              )}
            </div>
          ) : (
            <button
              onClick={run}
              className="mt-6 w-full rounded-full bg-gold py-3.5 font-bold text-night hover:bg-gold-soft"
            >
              {reindexAll ? "Reprocessar" : "Indexar"} {total} foto{total > 1 ? "s" : ""}
            </button>
          )}
        </div>
      )}

      {log.length > 0 && (
        <ul className="max-h-80 overflow-auto rounded-2xl border border-white/10 bg-ink p-4 font-mono text-xs">
          {log.map((l, i) => (
            <li key={i} className={`flex items-start gap-1.5 ${l.error ? "text-red-300" : "text-white/60"}`}>
              {l.error ? <X className="mt-px size-3.5 shrink-0" aria-hidden /> : <Check className="mt-px size-3.5 shrink-0" aria-hidden />}
              <span>{l.error ? `${l.name}: ${l.error}` : `${l.name} – ${l.faces} rosto(s)`}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-wider text-white/50">{label}</dt>
      <dd className="mt-1 font-display text-3xl text-gold">{value}</dd>
    </div>
  );
}
