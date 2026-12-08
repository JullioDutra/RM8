import "server-only";
import { timingSafeEqual } from "node:crypto";

export function isAdmin(req: Request) {
  const expected = process.env.ADMIN_PASSWORD;
  const given = req.headers.get("x-admin-key");
  if (!expected || !given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Resposta padrão para senha errada. */
export const denied = () => Response.json({ error: "Senha incorreta" }, { status: 401 });

/** Imagem enviada pelo navegador como data URL (já reduzida lá). */
export function parseImage(dataUrl: unknown, maxBytes: number) {
  if (typeof dataUrl !== "string") return null;
  const m = dataUrl.match(/^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/);
  if (!m) return null;
  const bytes = Buffer.from(m[2], "base64");
  if (!bytes.length || bytes.length > maxBytes) return null;
  const ext = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" }[m[1]]!;
  return { type: m[1], ext, bytes };
}
