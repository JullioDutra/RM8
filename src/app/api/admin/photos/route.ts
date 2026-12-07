import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/admin";
import { parseDescriptor, toVector } from "@/lib/descriptor";
import { isValidDriveId } from "@/lib/drive";
import { getEvent } from "@/lib/events";
import { db } from "@/lib/supabase";

type Body = {
  event: string;
  driveFileId: string;
  name: string;
  width?: number;
  height?: number;
  faces: { descriptor: unknown; box?: unknown }[];
};

/** Salva uma foto indexada e os rostos encontrados nela. */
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
        indexed_at: new Date().toISOString(),
      },
      { onConflict: "drive_file_id" },
    )
    .select("id")
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  await db().from("faces").delete().eq("photo_id", photo.id);
  if (descriptors.length) {
    const { error: facesError } = await db()
      .from("faces")
      .insert(
        descriptors.map((d, i) => ({
          photo_id: photo.id,
          event: body.event,
          descriptor: toVector(d!),
          box: body.faces[i].box ?? null,
        })),
      );
    if (facesError) return NextResponse.json({ error: facesError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, faces: descriptors.length });
}
