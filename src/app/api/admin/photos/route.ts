import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { parseDescriptor, toVector } from "@/lib/descriptor";
import { isValidDriveId } from "@/lib/drive";
import { getEvent } from "@/lib/events";
import { db } from "@/lib/supabase";

export const preferredRegion = "gru1";

type Body = {
  event: string;
  driveFileId: string;
  name: string;
  width?: number;
  height?: number;
  faces: { descriptor: unknown; box?: unknown }[];
  /** Miniatura gerada no navegador: data URL "data:image/webp;base64,..." */
  thumb?: string;
};

const MAX_THUMB = 400 * 1024;

/** Salva uma foto indexada, a miniatura e os rostos encontrados nela. */
export async function POST(req: Request) {
  if (!isAdmin(req)) return NextResponse.json({ error: "Senha incorreta" }, { status: 401 });

  const body = (await req.json()) as Body;
  if (!getEvent(body.event) || !isValidDriveId(body.driveFileId) || !Array.isArray(body.faces)) {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }
  const descriptors = body.faces.map((f) => parseDescriptor(f.descriptor));
  if (descriptors.some((d) => !d)) {
    return NextResponse.json({ error: "Descritor inválido" }, { status: 400 });
  }

  // Miniatura → Supabase Storage (CDN). Falha aqui não impede a indexação.
  let thumbPath: string | null = null;
  const m = body.thumb?.match(/^data:(image\/(?:webp|jpeg));base64,(.+)$/);
  if (m) {
    const bytes = Buffer.from(m[2], "base64");
    if (bytes.length <= MAX_THUMB) {
      const path = `${body.event}/${body.driveFileId}.${m[1] === "image/webp" ? "webp" : "jpg"}`;
      const { error } = await db()
        .storage.from("thumbs")
        .upload(path, bytes, { contentType: m[1], upsert: true, cacheControl: "31536000" });
      if (!error) thumbPath = path;
    }
  }

  const { data: photo, error } = await db()
    .from("photos")
    .upsert(
      {
        event: body.event,
        drive_file_id: body.driveFileId,
        name: String(body.name).slice(0, 300),
        width: body.width ?? null,
        height: body.height ?? null,
        face_count: descriptors.length,
        thumb_path: thumbPath,
        indexed_at: new Date().toISOString(),
        model: "arcface",
      },
      { onConflict: "drive_file_id" },
    )
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { error: delError } = await db().from("faces").delete().eq("photo_id", photo.id);
  if (delError) return NextResponse.json({ error: delError.message }, { status: 500 });
  if (descriptors.length) {
    const { error: facesError } = await db()
      .from("faces")
      .insert(
        descriptors.map((d, i) => ({
          photo_id: photo.id,
          event: body.event,
          embedding: toVector(d!),
          box: body.faces[i].box ?? null,
        })),
      );
    if (facesError) return NextResponse.json({ error: facesError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, faces: descriptors.length, thumb: !!thumbPath });
}
