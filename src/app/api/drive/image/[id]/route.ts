import { isValidDriveId, thumbnailUrl } from "@/lib/drive";

export const preferredRegion = "gru1";

const SIZES = [400, 800, 1600, 2048] as const;

/**
 * Proxy de miniaturas do Drive: evita problemas de CORS na hora de
 * processar as fotos no navegador e deixa a CDN guardar em cache.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isValidDriveId(id)) return new Response("id inválido", { status: 400 });

  const wanted = Number(new URL(req.url).searchParams.get("w")) || 800;
  const width = SIZES.find((s) => s >= wanted) ?? 2048;

  let upstream: Response;
  try {
    upstream = await fetch(thumbnailUrl(id, width), { redirect: "follow" });
  } catch {
    return new Response("Drive indisponível", { status: 502 });
  }
  const type = upstream.headers.get("content-type") ?? "";
  if (!upstream.ok || !type.startsWith("image/")) {
    return new Response("imagem indisponível", { status: 404 });
  }
  return new Response(upstream.body, {
    headers: {
      "content-type": type,
      "cache-control": "public, max-age=86400, s-maxage=604800, immutable",
    },
  });
}
