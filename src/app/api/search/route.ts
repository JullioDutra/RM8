import { NextResponse } from "next/server";
import { MATCH_MAYBE, MATCH_SURE, parseDescriptor, toVector } from "@/lib/descriptor";
import { getEvent } from "@/lib/events";
import { db } from "@/lib/supabase";

/**
 * Recebe só o descritor numérico do rosto (calculado no celular da pessoa).
 * A selfie em si nunca sai do aparelho e nada é armazenado.
 */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { event?: string; descriptor?: unknown } | null;
  const descriptor = parseDescriptor(body?.descriptor);
  if (!body?.event || !getEvent(body.event) || !descriptor) {
    return NextResponse.json({ error: "Dados inválidos" }, { status: 400 });
  }

  const { data, error } = await db().rpc("match_faces", {
    query: toVector(descriptor),
    event_slug: body.event,
    max_distance: MATCH_MAYBE,
    max_results: 300,
  });
  if (error) return NextResponse.json({ error: "Erro na busca" }, { status: 500 });

  const photos = (data as { drive_file_id: string; name: string; width: number | null; height: number | null; distance: number }[]).map(
    (p) => ({
      id: p.drive_file_id,
      name: p.name,
      width: p.width,
      height: p.height,
      sure: p.distance <= MATCH_SURE,
    }),
  );
  return NextResponse.json({ photos });
}
