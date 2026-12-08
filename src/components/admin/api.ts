"use client";

/** Chamada às rotas /api/admin com a senha; lança Error com a mensagem do servidor. */
export async function adminFetch<T = { ok: true }>(key: string, url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { "content-type": "application/json", "x-admin-key": key, ...(init.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? `Erro ${res.status}`);
  return data as T;
}

/** Reduz a imagem no navegador antes de enviar (WebP; PNG no Safari antigo, que não gera WebP). */
export async function shrinkImage(file: File, maxSide: number, quality = 0.82) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  let data = c.toDataURL("image/webp", quality);
  if (!data.startsWith("data:image/webp")) data = c.toDataURL("image/png");
  return { data, width: c.width, height: c.height };
}

export const field = "w-full rounded-lg border border-white/10 bg-night px-3 py-2.5 text-white placeholder:text-white/30";
export const btn = "rounded-lg px-4 py-2.5 font-semibold disabled:opacity-50";
