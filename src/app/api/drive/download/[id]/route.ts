import { isValidDriveId, thumbnailUrl } from "@/lib/drive";

export const preferredRegion = "gru1";

/**
 * Download em JPEG de alta resolução.
 * As fotos do encontro estão em HEIC (iPhone), que Android e Windows não abrem;
 * o Google converte para JPEG e nós entregamos como arquivo para salvar.
 */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isValidDriveId(id)) return new Response("id inválido", { status: 400 });

  const rawName = new URL(req.url).searchParams.get("name") ?? "foto";
  const base = rawName.replace(/\.[^.]+$/, "").replace(/[^\w\-]+/g, "_").slice(0, 80) || "foto";

  let upstream: Response;
  try {
    upstream = await fetch(thumbnailUrl(id, 4000), { redirect: "follow" });
  } catch {
    return new Response("Drive indisponível", { status: 502 });
  }
  const type = upstream.headers.get("content-type") ?? "";
  if (!upstream.ok || !type.startsWith("image/")) return new Response("imagem indisponível", { status: 404 });

  return new Response(upstream.body, {
    headers: {
      "content-type": type,
      "content-disposition": `attachment; filename="RM8-Metamorfose-${base}.jpg"`,
      "cache-control": "public, max-age=86400",
    },
  });
}
