"use client";

import { useCallback, useEffect, useState } from "react";
import { adminFetch, btn, shrinkImage } from "./api";

export function LogoAdmin({ adminKey }: { adminKey: string }) {
  const [logo, setLogo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setLogo((await adminFetch<{ logo: string | null }>(adminKey, "/api/admin/logo")).logo);
    } catch (e) {
      setError((e as Error).message);
    }
  }, [adminKey]);
  useEffect(() => {
    load();
  }, [load]);

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      const img = await shrinkImage(file, 800, 0.92);
      await adminFetch(adminKey, "/api/admin/logo", { method: "POST", body: JSON.stringify({ image: img.data }) });
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!confirm("Voltar para a marca em texto?")) return;
    try {
      await adminFetch(adminKey, "/api/admin/logo", { method: "DELETE" });
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <p className="max-w-lg text-sm text-white/60">
        A logo aparece no topo, no rodapé e no fim da página inicial. Use a imagem oficial (PNG ou JPG,
        de preferência quadrada).
      </p>
      {error && <p className="rounded-xl bg-red-500/15 px-4 py-3 text-sm text-red-100">{error}</p>}
      <div className="flex flex-wrap items-center gap-6 rounded-2xl border border-white/10 bg-ink p-6">
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={logo} alt="Logo atual" className="size-40 rounded-xl object-contain" />
        ) : (
          <div className="flex size-40 items-center justify-center rounded-xl bg-night text-center text-sm text-white/40">
            Sem logo
            <br />
            (marca em texto)
          </div>
        )}
        <div className="flex flex-col gap-3">
          <label className={`${btn} cursor-pointer bg-gold text-center text-night ${busy ? "pointer-events-none opacity-50" : ""}`}>
            {busy ? "Enviando…" : logo ? "Trocar logo" : "Enviar logo"}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) upload(f);
                e.target.value = "";
              }}
            />
          </label>
          {logo && (
            <button onClick={remove} className={`${btn} bg-white/10`}>
              Remover
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
