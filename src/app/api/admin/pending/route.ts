import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { listFolderImages } from "@/lib/drive";
import { getEvent } from "@/lib/events";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/** Lista as fotos do Drive que ainda não foram indexadas. */
export async function GET(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Senha incorreta" }, { status: 401 });

  const params = new URL(req.url).searchParams;
  const slug = params.get("event") ?? "";
  const all = params.get("all") === "1"; // reprocessar tudo (ex.: gerar miniaturas)
  const event = getEvent(slug);
  if (!event) return NextResponse.json({ error: "Evento não encontrado" }, { status: 404 });
  const folderId = process.env[event.folderEnv];
  if (!folderId) {
    return NextResponse.json({ error: `Configure ${event.folderEnv}` }, { status: 500 });
  }

  try {
    const images = await listFolderImages(folderId);

    const indexed = new Set<string>();
    let faces = 0;
    for (let from = 0; ; from += 1000) {
      const { data, error } = await db()
        .from("photos")
        .select("drive_file_id, face_count, model")
        .eq("event", slug)
        .range(from, from + 999);
      if (error) throw error;
      // fotos indexadas com o modelo antigo (face-api) entram de novo na fila
      data.forEach((r) => {
        if (r.model !== "arcface") return;
        indexed.add(r.drive_file_id);
        faces += r.face_count;
      });
      if (data.length < 1000) break;
    }

    return NextResponse.json({
      total: images.length,
      indexed: indexed.size,
      faces,
      pending: all ? images : images.filter((i) => !indexed.has(i.id)),
    });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
